# Registro de cambios

Formato libre, en español, una entrada por versión publicada.

## 2.4.4 — 2026-12-31

Arreglos tras la revisión de la app para su escaparate en GitHub.

- **Pictogramas automáticos más fiables**: ya no se coge el primer resultado de la
  búsqueda amplia de ARASAAC («Beber agua» daba «prohibido beber durante el embarazo»).
  Ahora se pregunta en cascada —la frase, la frase sin el «-se» reflexivo, la búsqueda
  amplia eligiendo por coincidencia de palabras clave y la palabra principal—, con
  cuatro consultas como máximo por término. Si nada coincide de verdad, el paso queda
  sin pictograma y se elige a mano. Medido con 46 frases de rutinas: de 14 a 46
  razonables.
  Si ARASAAC no contesta (sin red, error del servidor, más de 8 s), se deja de
  preguntar por ese paso y por los siguientes: el tablero se crea enseguida y esos pasos
  quedan sin pictograma. La numeración de lista («1. Leer») ya no entra en la búsqueda.
- **Privacidad dicha con claridad**: junto al interruptor «Pictogramas automáticos» se
  avisa de que, mientras esté activado, el título de cada paso se envía a ARASAAC.
  `PRIVACIDAD.md`, la guía y la ayuda dejan de decir que no se envía nada.
- **El botón de ayuda** ya no tapa «Anterior» en «Presentar en secuencia» ni las tarjetas
  de la primera columna.
- **Contraste**: títulos de «Crear tablero desde Markdown» y de la ficha de tarea en modo
  color; opción elegida de «Modo visual» y «Contraste» en tinta electrónica. Todo en AA.
- **Crear desde Markdown**: una línea «# Título» da nombre al tablero y no cuenta como
  paso; el contador anuncia los pasos que de verdad se crean.
- **Guía**: la copia JSON se recupera pegándola en «Crear desde Markdown»; compartir con
  el alumnado necesita cuenta Pro.

## 2.4.3 — 2026-10-15

- **El hub de aula se guarda en el servidor** (cuenta Pro): áreas, franjas y horario se
  comparten entre dispositivos; gana la copia más reciente y, si el servidor está
  vacío, se sube la local. Tabla `user_hub_configs` y `GET/PUT /api/v1/hub`.
- **Horario por semanas**: las áreas de la rejilla son la plantilla que se repite cada
  semana; el tablero de cada celda va por fecha. Al asignar un tablero, por defecto
  «solo ese día» (recibe fecha y hora prevista, ficha nueva `scheduledTime`, también
  leída de `hora:` en el `.md`); «todas las semanas» fija el tablero para rutinas.
  Navegación por semanas con fechas en las cabeceras. Así se prepara la semana que
  viene sin tocar la de hoy.
- **Inicio**: bajo «¿Qué toca hoy?», las franjas de hoy con la de ahora destacada y
  el tablero que abre; se recalcula cada minuto.
- **Soltar un `.md` sobre un área** del hub abre el asistente con el archivo cargado y
  el tablero nace en esa área.
- `comprobar_migraciones.py` solo inspecciona `upgrade()`: el `drop_table` de un
  `downgrade` que deshace un `create_table` no corre en el despliegue.

## 2.4.2 — 2026-10-13

- **El horario es lo primero del aula**: la pestaña «Aula» y «Entrar en Pasos Aula»
  abren el horario semanal; desde cada franja se entra en su tablero. El Kanban sigue
  en el menú «Vistas».
- **Celdas del horario**: altura mínima en vez de fija. Con letra grande el enlace al
  tablero se salía de la celda y parecía estar en la franja siguiente; ahora el área y
  el tablero conviven siempre en su franja.
- «Crear Nuevo» desde la barra (hub, agenda…) conserva la ficha del tablero; se perdía
  en la mezcla de la 2.4.1.

## 2.4.1 — 2026-10-13

Reorganización de la experiencia tras una auditoría UX integral, mezclada con el hub
de aula que corría en producción desde la 2.4.0. (La 2.4.0 publicada el 13-10 por la
mañana carecía del hub, el horario y la ficha; se revirtió a la release anterior.)

Reorganización UX
(`docs/AUDITORIA_UX_20261013.md`). Decisiones de producto: el código de clase es
siempre ABC-1234, compartir con la clase requiere cuenta Pro (gratuita), el
alumnado entra solo por código y el borrado pide la palabra ELIMINAR.

- **Compartir con la clase**: el servidor genera códigos ABC-1234 (antes 8
  caracteres que la página `/codigo` rechazaba) y acepta el código sin guión o en
  minúsculas; enlace directo `/compartir/CODIGO`; un solo panel con código para
  dictar, QR para proyectar, caducidad elegible (1 día, 1 semana, 1 mes) y
  accesos; el código vigente se reutiliza en vez de crear uno nuevo cada vez.
- **Barra de navegación única** (AppHeader) en todas las vistas, con selector de
  tablero, menú «Vistas» y un solo menú de usuario; Presentar, Secuencia y Hoy
  recuperan la navegación; desaparecen los «Volver al tablero» redundantes.
- **Crear desde Markdown** como acción primaria: botón permanente, primera
  opción al empezar y enlace desde «Nuevo tablero».
- **Eliminar tableros** desde «Mis Tableros» con selección múltiple y una sola
  confirmación; en Pro se borra también en el servidor.
- **Inicio** muestra los tableros del docente y las dos formas de empezar.
- **Barra lateral** de aula reducida a Entrada rápida y Panel docente (pestañas
  Resumen · Alumnado · Actividad); en iPad y móvil se abre como cajón.
- Tarjetas de aula sin responsable, esfuerzo ni dependencias; el login local ya
  no ofrece el rol alumno; la vista Hoy en local no llama al servidor.
- Poda: bloque oculto del login, rutas antiguas, preferencias de paneles,
  nomenclatura («Centro de datos», eventos del alumnado en castellano).
- Pila local para probar el modo Pro sin PostgreSQL ni Authentik
  (`scripts/dev-stack.sh`) y QA automatizado del flujo completo
  (`scripts/qa-pro-flow.mjs`), documentados en `docs/TESTING.md`.
- **Hub de aula y horario** en el menú «Vistas» de la barra única; la ficha del
  tablero (asignatura, grupo, fecha, unidad) junto al título.

Hub de aula con áreas de verdad y horario semanal (mejoras sobre la 2.4.0):

- **Áreas como tarjetas**: escribir el nombre y pulsar Enter crea el área al instante, aunque
  esté vacía. Antes la columna solo aparecía al arrastrar un tablero dentro. Cada área tiene
  color (paleta Cinco Mundos o color libre), se renombra con doble clic (la asignatura de sus
  tableros cambia con ella), se sube o baja y se elimina sin borrar tableros: pasan a «Sin
  asignatura».
- **Tableros dentro del área**: menú «···» con «Quitar del área» y «Eliminar tablero» (con
  confirmación; en Pro se borra también en el servidor). Un desplegable trae tableros ya
  existentes y «Nuevo» crea uno dentro del área. Las asignaturas que ya traían los tableros se
  convierten en áreas solas.
- **Horario semanal** (`/aula/hub?vista=horario`): franjas editables en filas, lunes a viernes
  en columnas; cada celda lleva un área y el tablero que se abre al pulsarla. El día de hoy
  queda resaltado.
- La configuración del hub (áreas, colores, horario) se guarda en el navegador por docente,
  en `hubByUser`. No viaja aún al servidor.
- Sync Pro: ante un 429 (límite de peticiones de Nginx) la vuelta se detiene y se reintenta
  sola al minuto, en vez de fallar tablero a tablero.
- `createBoard` en Pro descartaba la ficha pasada en las opciones; ya la conserva.

## 2.4.0 — 2026-10-04

Hub de aula y plantilla de sesión v2.

- **Eliminar tableros** desde «Mis Tableros»: papelera junto a cada tablero propio, con
  confirmación. En Pro se borra primero en el servidor. Antes la acción existía pero nada la
  llamaba.
- **Ficha del tablero**: asignatura, curso o grupo, fecha prevista y unidad. Se rellena al
  crear el tablero o desde el chip junto al título. Viaja en `boards.metadata` (sin migración)
  y se sincroniza en Pro. El `GET /boards/{id}` no devolvía todos los campos: ya usa la misma
  respuesta que el listado.
- **Hub de aula** (`/aula/hub`): una columna por asignatura, tableros ordenados por fecha
  prevista con estado Hoy / Pasada / Próxima, fecha editable en la tarjeta y arrastre entre
  asignaturas. Enlazado desde el menú «···» y la home.
- **Plantilla de sesión v2** (`docs/PLANTILLA_SESION.md`): cabecera YAML que rellena la ficha;
  sub-puntos `objetivo:`, `apoyo:`, `evidencia:`, `siguiente:` que van a los campos
  pedagógicos de la tarea; `{picto: término}` fuerza la búsqueda y `{picto: 6456}` fija el ID
  de ARASAAC. La v1 se lee igual. Prompt nuevo para agentes en la FAQ.
- Sync: el espacio (org/equipo) y la ficha entran en la huella; se recuerda por tablero qué
  rechazó el servidor; lo importado con el asistente se guarda; el iPad deja elegir el .md.

## 2.3.1 — 2026-09-26

Corrección tras la evaluación VCER (rúbrica de valoración de recursos educativos digitales).

- Publicado el código de la 2.3.0 que ya corría en producción (art. 13 AGPL) y etiquetado.
- Accesibilidad: nombres accesibles en botones «X», `htmlFor` en los selects del modal,
  contraste ≥4,5:1 en el texto auxiliar del modo tinta electrónica y en los colores de
  mundo usados como texto, mover tareas con teclado (KeyboardSensor), `h1` en el tablero.
- Créditos: CREDITS.md, fórmula de atribución de ARASAAC en el pie, OFL.txt junto a las
  tipografías; eliminado `vite.svg`.
- Coherencia: tutorial, FAQ y GUIA_USUARIO.md actualizados a lo que la app hace.
- Licencia: COPYRIGHT y AUTHORS alineados con la doble licencia.
- README: secciones «Hecho con IA» y «Cómo modificarlo»; DECISIONES.md y este CHANGELOG.

## 2.3.0 — 2026-09-25

- «Entrar con el móvil»: QR en el ordenador y aprobación desde el móvil vía Authentik
  (flujo de código de dispositivo).
- Crear la sesión arrastrando la plantilla `.md` sobre el tablero (Apertura, Núcleo,
  Cierre y Recordatorios); prompt para generarla en la FAQ.
- Pruebas nuevas de frontend (parsers, sessionTemplate, EntrarConMovil), de backend
  (dispositivo, arranque, log, política de secretos) y e2e (PWA, arrastrar sesión).

## 2.2.0 — 2026-09-06

- Primera publicación en `edumind-es/pasos-v2`; autoría única de Luis Vilela Acuña.
- Arranque abortado si los secretos JWT son inseguros.
- El alumnado ya no indica alias: clave anónima y apodo calculado (2026-08-25).
