import multiprocessing
import os

bind = os.getenv("PASOS_GUNICORN_BIND", "127.0.0.1:9150")
workers = int(os.getenv("PASOS_GUNICORN_WORKERS", str(max(2, multiprocessing.cpu_count() // 2))))
worker_class = "uvicorn.workers.UvicornWorker"
threads = int(os.getenv("PASOS_GUNICORN_THREADS", "2"))
timeout = int(os.getenv("PASOS_GUNICORN_TIMEOUT", "45"))
graceful_timeout = int(os.getenv("PASOS_GUNICORN_GRACEFUL_TIMEOUT", "30"))
keepalive = int(os.getenv("PASOS_GUNICORN_KEEPALIVE", "5"))
max_requests = int(os.getenv("PASOS_GUNICORN_MAX_REQUESTS", "1000"))
max_requests_jitter = int(os.getenv("PASOS_GUNICORN_MAX_REQUESTS_JITTER", "100"))
accesslog = "-"
errorlog = "-"
capture_output = True
loglevel = os.getenv("PASOS_LOG_LEVEL", "info").lower()
proc_name = "pasos-api"

# Socket de control de gunicorn (>= 25.1, para la orden `gunicornc`): desactivado.
# Por defecto gunicorn lo abre en $XDG_RUNTIME_DIR/gunicorn.ctl y, si esa variable
# no existe —caso de la unidad systemd—, en $HOME/.gunicorn/gunicorn.ctl. Con
# User=www-data eso es /var/www/.gunicorn/, fuera de las rutas previstas para el
# servicio (/var/www/pasos/shared y /var/log/pasos). Si no puede crearlo no
# impide arrancar: solo deja un «Control server error» en el log en cada
# arranque. No lo usamos: los reinicios y recargas los hace systemd.
# gunicorn < 25.1 ignora esta opción (no la conoce), así que no rompe nada.
control_socket_disable = True
