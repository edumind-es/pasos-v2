# Punto de entrada de gunicorn: la unidad systemd arranca `wsgi:app`.
# El `__all__` no es decorativo: marca el re-export para que el linter no
# elimine el import por "no usado" y deje el backend sin arrancar.
from app.main import app

__all__ = ["app"]
