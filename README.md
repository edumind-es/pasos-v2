# Pasos

[![Pasos. ¿Y ahora qué toca? Está en la pizarra.](docs/capturas/portada.jpg)](https://pasos.edumind.es)

Convierte una lista de tareas en una rutina con dibujos que tu clase puede seguir paso a paso.
Es gratis, se abre en el navegador y no hace falta cuenta.

**[Abrir Pasos](https://pasos.edumind.es)** · [Tus datos](#dónde-están-los-datos) · [Escribir a Luis](mailto:contacto@edumind.es)

## De la lista a la pizarra

![Se escribe una lista de seis pasos, la app la convierte en un tablero con dibujos y se proyecta un paso cada vez](docs/capturas/lista-tablero-pizarra.gif)

Escribe un paso en cada línea. Pasos busca un dibujo para cada uno y tú los proyectas de uno en uno.
En la imagen va acelerado.

## Así es por dentro

| | |
|---|---|
| [![Tablero con los pasos por hacer, en proceso y terminados](docs/capturas/tablero.png)](docs/capturas/tablero.png)<br>**El tablero**<br>Qué falta, qué está en marcha y qué está hecho. | [![Paso «Lavar las manos» en grande, con un temporizador de tres minutos](docs/capturas/pizarra.png)](docs/capturas/pizarra.png)<br>**En la pizarra**<br>Un paso en grande, con su tiempo. |
| [![Ventana donde se pega la lista de pasos](docs/capturas/lista.png)](docs/capturas/lista.png)<br>**Crear desde una lista**<br>Escríbela, pégala o arrastra un archivo. | [![Búsqueda de pictogramas para la tarea «Leer»](docs/capturas/pictogramas.png)](docs/capturas/pictogramas.png)<br>**Elegir el dibujo**<br>Busca otro si el primero no te convence. |
| [![Horario semanal con cuatro clases y su tablero](docs/capturas/horario.png)](docs/capturas/horario.png)<br>**Tu semana**<br>Cada clase abre su tablero. | [![Tablero en grises con letra OpenDyslexic y el panel de lectura abierto](docs/capturas/lectura.png)](docs/capturas/lectura.png)<br>**Cómo se lee**<br>Letra, tamaño, contraste y modo sin color. |

Los nombres y los datos de las capturas son inventados.

## Qué más hace

- **Trae plantillas:** rutina de mañana, aula estructurada y sesión de lenguaje.
- **Entiende una sesión completa** con apertura, núcleo y cierre, si sigues [su plantilla](docs/PLANTILLA_SESION.md).
- **Se maneja con el teclado**, también para mover tarjetas.
- **Se abre sin conexión** si ya la habías usado en ese equipo. Para buscar dibujos nuevos hace falta internet.
- **Se comparte con un código** para que cada alumno marque sus pasos. Eso sí necesita una cuenta de docente, gratuita.

## Antes de usarlo en clase

**Mira todos los dibujos antes de proyectar.** El automático acierta mejor con pasos cortos, como «Leer» o «Lavarse las manos». Si no encuentra nada que encaje, el paso se queda sin dibujo. Para poner o cambiar uno, abre la tarea y entra en «Pictogramas».

Pon el tiempo en cada tarea si quieres que salga ya preparado en la pizarra.

Al entrar, la app se ve en grises. El color se activa en el menú de tu usuario.

## Dónde están los datos

- **Sin cuenta**, los tableros se quedan en tu navegador. Si borras sus datos, los pierdes. Guarda una copia en el menú de los tres puntos, tablero a tablero. Para recuperarla, abre el archivo, copia su contenido y pégalo en «Crear desde Markdown».
- **Con cuenta de docente**, se guardan en el servidor de Pasos, y quien lo administra puede leerlos. También guarda tu correo y tu nombre.

El riesgo está en lo que escribes: **los títulos de los pasos se envían a ARASAAC**, la web de los pictogramas, para buscar el dibujo. También cuando no tienes cuenta. No pongas nombres de alumnado en ellos. Si no quieres enviar nada, desactiva «Pictogramas automáticos» al crear el tablero.

Al alumnado que entra con un código no se le pide el nombre: la app le pone un apodo. El servidor guarda qué pasos completa, si pide ayuda y lo que entregue, y lo borra 30 días después de que caduque el código.

No hay estadísticas de uso ni anuncios. El detalle, con lo que falta por resolver, está en [Privacidad](PRIVACIDAD.md).

## ¿Qué necesitas?

| Tu caso | Ve aquí |
|---|---|
| Quiero probarlo ahora | [Abre Pasos](https://pasos.edumind.es) y elige «Entrar sin registro» |
| Tengo un código de clase | [Entra con tu código](https://pasos.edumind.es/codigo) |
| Quiero ver todo lo que hace | [Guía de uso](GUIA_USUARIO.md) |
| Tengo que explicarlo en el centro | [Privacidad](PRIVACIDAD.md) |
| Algo falla o no se entiende | [Cuéntalo aquí](https://github.com/edumind-es/pasos-v2/issues), sin datos de alumnado |

## ¿Puedo usarla en mi clase?

Sí. Es gratis y no tienes que pedir permiso. Úsala con tu alumnado y compártela con tu claustro y con quien quieras.

**¿Puedo adaptarla?** También. Si publicas tu versión, mantén la misma licencia libre y cita el original.

**¿Y el logo de EDUmind?** Déjalo tal cual. Puedes usar la app y compartirla gratis con su nombre y su logo, sin pedir permiso ni deber nada. Si la modificas y publicas tu versión, ponle [otro nombre y otro logo](TRADEMARKS.md), para que se sepa que es tuya. Si quieres vender algo con la marca EDUmind, escríbeme antes.

Los pictogramas son de Sergio Palao para ARASAAC, propiedad del Gobierno de Aragón, y no permiten uso comercial (CC BY-NC-SA). El resto del material ajeno está en [Créditos](CREDITS.md).

Pasos es un proyecto personal, no un producto oficial de ninguna administración.

**EDUmind® · Luis Vilela Acuña**

<sub>[Software libre](LICENSE): AGPL-3.0 o posterior, o EUPL-1.2, a tu elección. EDUmind® es marca registrada; puedes compartir gratis la app original con su nombre y su logo.</sub>

<details>
<summary><b>Para quien programa</b></summary>

Versión del código: 2.4.4 · [Cambios](CHANGELOG.md) · [Decisiones](DECISIONES.md) · [Privacidad](PRIVACIDAD.md) · [Créditos](CREDITS.md) · [Colaborar](CONTRIBUTING.md)

Frontend React (Vite) y backend FastAPI. Sin cuenta, la app funciona entera sin backend.

### Arrancar en local

Frontend:

```bash
npm install
npm run dev
npm run build
```

Backend:

```bash
cd backend
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
```

Usa solo configuración de ejemplo. Genera secretos nuevos para cualquier despliegue real.

### Pruebas

```bash
npm run test:run     # frontend (vitest)
npm run build        # incluye el chequeo de tipos
cd backend && pytest # backend
npx playwright test  # e2e (arranca el servidor de desarrollo y el build)
```

### Cómo modificarlo

- **Plantillas de tablero**: `src/utils/boardTemplates.ts` (`BUILT_IN_BOARD_TEMPLATES`).
  Columnas por defecto de cada tipo de tablero: `src/utils/boardPresets.ts`.
- **Plantilla de sesión `.md`** (la que se arrastra sobre el tablero): `src/utils/sessionTemplate.ts`;
  el prompt para generarla está en `src/components/FAQ.tsx`.
- **Analizadores del «Asistente IA»** (listas, guiones, Markdown → tareas; no usan IA):
  `src/utils/parsers.ts`, con sus pruebas en `parsers.test.ts`.
- **Fuente de pictogramas**: `src/utils/arasaac.ts` (búsqueda y URL de imagen). Si tu uso es
  comercial, cambia aquí la fuente: ARASAAC es CC BY-NC-SA (ver [CREDITS.md](CREDITS.md)).
- **Tema y contraste**: tokens en `src/index.css` (`@theme`) y `src/styles/eink.css`
  (tinta electrónica); el sistema Lámina vive vendorizado en `public/vendor/lamina-v1.css`.
- **Tipografías**: `public/fonts/` con sus `@font-face` en `src/index.css` y su licencia en
  `public/fonts/OFL.txt`.
- **Textos que ve el alumnado**: tutorial `src/components/InteractiveManual.tsx`, ayuda
  `src/components/FAQ.tsx`, apodos `src/utils/apodoAlumno.ts`.
- **Desactivar el modo Pro**: la app funciona entera en Express/Local sin backend. Si no
  despliegas la API, la portada seguirá ofreciendo «Modo Pro» pero fallará al conectar; para
  quitar la opción edita `src/pages/Login.tsx`. La URL de la API se cambia con
  `VITE_PASOS_API_BASE_URL` (por defecto `/api/v1`, `src/services/api/http.ts`).
- **Compilar**: `npm run build` deja la PWA en `dist/` (service worker incluido). Sírvela
  como estático; el backend es opcional.

### Hecho con IA

Este recurso se ha desarrollado con *vibe coding* con asistencia de IA (Claude Code y
ChatGPT), siguiendo la [política de IA de EDUmind](https://edumind.es/es/legal/ia). Lo que
ha comprobado el autor:

- Pruebas automáticas: 159 unitarias de frontend (vitest), 80 de backend
  (pytest) y 11 e2e con Playwright (acceso, tablero, PWA, arrastrar sesión), en verde.
- CI en GitHub Actions en cada push y PR: lint, tipos, pruebas, build y auditoría de
  dependencias que llegan al navegador (`.github/workflows/ci.yml`).
- Revisión de licencias y créditos del material ajeno (ARASAAC, tipografías, librerías).
- Revisión de los textos que ve el alumnado (tutorial, FAQ, apodos) y de la guía de usuario.
- Ejecución en navegador de escritorio y móvil, instalada como PWA, y auditoría automática de
  accesibilidad (axe) sobre el build.
- Pasos no usa ningún modelo de IA en tiempo de ejecución: el «Asistente IA» es un analizador
  de texto local.

### Colaborar

Se puede colaborar **sin programar**: contar cómo te ha ido en clase, reportar un fallo, revisar los textos o traducir. Todo el proyecto está en español. Empieza por [CONTRIBUTING.md](CONTRIBUTING.md) y el [código de conducta](CODE_OF_CONDUCT.md).

¿Un fallo de seguridad? No abras un issue público: ver [SECURITY.md](SECURITY.md).

Este repositorio es una *release saneada* para revisión y auditoría: no incluye secretos, configuración de despliegue ni datos de aula. Ver [OPEN_SOURCE_RELEASE.md](OPEN_SOURCE_RELEASE.md).

</details>
