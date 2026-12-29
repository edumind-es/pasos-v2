"""Arranca gunicorn DE VERDAD con la configuración de producción y lo para.

Las pruebas de pytest importan la aplicación, pero no levantan el servidor:
una versión nueva de gunicorn o de uvicorn puede romper el arranque (worker que
ya no existe, opción renombrada, socket heredado que deja de heredarse) con
todas las pruebas en verde. Esto lo comprueba antes de fusionar.

Hace dos arranques con `gunicorn.conf.py` y el worker real:

1. **bind**: gunicorn abre él mismo el puerto (arranque a mano).
2. **socket**: el puerto lo abre este script y gunicorn lo hereda por
   `LISTEN_FDS`/`LISTEN_PID`, igual que con `pasos-api.socket` en producción.
   `bind` apunta adrede a OTRO puerto: si gunicorn dejara de heredar, la salud
   no respondería en el puerto heredado y la prueba fallaría.

En los dos espera a que `GET /api/v1/health` devuelva 200, manda SIGTERM y
exige salida limpia (código 0). Además imita el entorno de la unidad systemd
(sin `XDG_RUNTIME_DIR` y con un `HOME` en el que no se puede escribir) y falla
si gunicorn intenta abrir su socket de control o deja algún error en el log.

Uso (desde `backend/`):  python probar_arranque.py
"""

from __future__ import annotations

import os
import shlex
import signal
import socket
import stat
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

BACKEND = Path(__file__).resolve().parent
ESPERA_ARRANQUE_S = 40
ESPERA_PARADA_S = 40
# Frases que no deben aparecer en la salida de gunicorn.
PROHIBIDAS = (
    "Control socket listening",  # el socket de control debe estar desactivado
    "Control server error",  # ...y ni siquiera debe intentarlo
    "[ERROR]",
    "[CRITICAL]",
    "Traceback (most recent call last)",
)


def puerto_libre() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def puerto_escucha(puerto: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(1)
        return s.connect_ex(("127.0.0.1", puerto)) == 0


def entorno(home: str, bind: str) -> dict[str, str]:
    env = dict(os.environ)
    # Como en la unidad systemd: no hay sesión de usuario ni /run/user/<uid>.
    env.pop("XDG_RUNTIME_DIR", None)
    env.pop("LISTEN_FDS", None)
    env.pop("LISTEN_PID", None)
    env.update(
        HOME=home,
        PASOS_APP_ENV="test",
        PASOS_GUNICORN_BIND=bind,
        PASOS_GUNICORN_WORKERS="2",
    )
    return env


def esperar_salud(puerto: int, proceso: subprocess.Popen[bytes]) -> None:
    url = f"http://127.0.0.1:{puerto}/api/v1/health"
    limite = time.monotonic() + ESPERA_ARRANQUE_S
    ultimo = "sin respuesta"
    while time.monotonic() < limite:
        if proceso.poll() is not None:
            raise RuntimeError(f"gunicorn terminó solo con código {proceso.returncode}")
        try:
            with urllib.request.urlopen(url, timeout=2) as respuesta:
                if respuesta.status == 200:
                    return
                ultimo = f"HTTP {respuesta.status}"
        except (urllib.error.URLError, OSError) as exc:
            ultimo = str(exc)
        time.sleep(0.25)
    raise RuntimeError(f"{url} no devolvió 200 en {ESPERA_ARRANQUE_S} s ({ultimo})")


def probar(modo: str) -> None:
    orden = [sys.executable, "-m", "gunicorn", "-c", "gunicorn.conf.py", "wsgi:app"]
    oyente: socket.socket | None = None

    with tempfile.TemporaryDirectory(prefix="pasos-arranque-") as tmp:
        home = Path(tmp) / "home"
        home.mkdir()
        home.chmod(stat.S_IRUSR | stat.S_IXUSR)  # r-x: no se puede crear nada dentro
        registro = Path(tmp) / "gunicorn.log"

        if modo == "socket":
            # El padre abre el puerto y se lo cede a gunicorn como descriptor 3,
            # que es lo que hace systemd con pasos-api.socket.
            oyente = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            oyente.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            oyente.bind(("127.0.0.1", 0))
            oyente.listen(128)
            puerto = int(oyente.getsockname()[1])
            puerto_bind = puerto_libre()  # reserva: NO debe llegar a usarse
            fd = oyente.fileno()
            os.set_inheritable(fd, True)
            # LISTEN_PID tiene que ser el PID del propio gunicorn: por eso se
            # fija en el shell y luego `exec`, que conserva el PID.
            guion = f"exec 3<&{fd}; export LISTEN_FDS=1 LISTEN_PID=$$; exec {shlex.join(orden)}"
            lanzar: list[str] = ["sh", "-c", guion]
            extra = {"pass_fds": (fd,)}
        else:
            puerto = puerto_libre()
            puerto_bind = puerto
            lanzar = orden
            extra = {}

        with registro.open("wb") as salida:
            proceso = subprocess.Popen(
                lanzar,
                cwd=BACKEND,
                env=entorno(str(home), f"127.0.0.1:{puerto_bind}"),
                stdout=salida,
                stderr=subprocess.STDOUT,
                **extra,
            )
            try:
                esperar_salud(puerto, proceso)
                if modo == "socket" and puerto_escucha(puerto_bind):
                    raise RuntimeError(
                        "gunicorn abrió el puerto de `bind` en vez de heredar el socket"
                    )
                # Margen para que el árbitro termine de arrancar (el socket de
                # control, si lo hubiera, se abre después de los workers).
                time.sleep(2)
                proceso.send_signal(signal.SIGTERM)
                codigo = proceso.wait(timeout=ESPERA_PARADA_S)
            except BaseException:
                proceso.kill()
                proceso.wait()
                salida.flush()
                print(registro.read_text(errors="replace"), file=sys.stderr)
                raise
            finally:
                if oyente is not None:
                    oyente.close()

        texto = registro.read_text(errors="replace")
        fallos = [frase for frase in PROHIBIDAS if frase in texto]
        if codigo != 0:
            fallos.append(f"código de salida {codigo} tras SIGTERM")
        if any(home.iterdir()):
            fallos.append("gunicorn escribió en HOME")
        if modo == "socket" and "fd://3" not in texto and f":{puerto} " not in texto:
            fallos.append("el log no menciona el socket heredado")
        if fallos:
            print(texto, file=sys.stderr)
            raise RuntimeError(f"arranque «{modo}»: " + "; ".join(fallos))

    print(f"OK arranque «{modo}»: salud 200 en el puerto {puerto} y parada limpia")


def main() -> int:
    for modo in ("bind", "socket"):
        probar(modo)
    return 0


if __name__ == "__main__":
    sys.exit(main())
