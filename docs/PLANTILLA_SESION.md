# Plantilla de sesión (.md) — especificación v2

Documento de contrato entre Pasos y cualquier agente de IA que genere sesiones.
El lector vive en `src/utils/sessionTemplate.ts`; las pruebas en
`src/utils/sessionTemplate.test.ts` son el contrato ejecutable. Si cambias una
cosa, cambia la otra.

Se arrastra el `.md` sobre el tablero (o se suelta en el Asistente Mágico) y
Pasos crea el tablero con Apertura, Núcleo, Cierre y Recordatorios, rellena
la **ficha** (asignatura, grupo, fecha prevista, unidad) para el **hub de
aula**, y busca o fija los **pictogramas ARASAAC** de cada paso.

## 1. Estructura

```markdown
---
asignatura: Educación Física
grupo: 3.º A
fecha: 2026-10-06
hora: 10:00
unidad: UD 2 · Equilibrios
objetivos:
  - Mantener el equilibrio estático 5 segundos
  - Respetar el turno en el circuito
criterios: CE 3.2
---
# Mar 06/10 · 10:00 · Equilibrios y giros

## Secuencia

- [ ] **Semáforo emocional (2 min)** {picto: semáforo} — cada alumno/a coloca su marcador
  - objetivo: Identificar cómo llego a clase
  - apoyo: Tarjetas de colores en la pared
- [ ] **Anticipación visible (1 min)** {picto: 6456} — mostrar la secuencia de hoy

### Núcleo

- [ ] **Calentamiento (5 min)** {picto: correr} — desplazamientos variados
- [ ] **Circuito de equilibrios (10 min)** {picto: equilibrio} — por parejas, banco sueco
  - evidencia: Foto en el banco sueco con los brazos en cruz
  - siguiente: Añadir el giro de 180º
- [ ] **Recoger material (2 min)** {picto: recoger}

- [ ] **Cierre (2 min)** — semáforo emocional de cierre, comparar con el de apertura
- [ ] **Anticipar (1 min)** {picto: después} — qué toca en la siguiente sesión

## Accesibilidad

- [ ] Cuerpo 14-16 pt en todo material proyectado, alto contraste
- [ ] Nada codificado solo por color

## Notas

Se califica el criterio CE 3.2.
```

Todo lo que no sea `## Secuencia` con al menos una casilla es opcional. Una
plantilla de la versión 1 (sin cabecera ni marcas) se sigue leyendo igual.

## 2. Cabecera YAML (ficha del tablero)

Entre dos líneas `---` al principio del archivo. Solo `clave: valor` y listas
con `- `; nada más de YAML.

| Clave | Sinónimos admitidos | Va a | Formato |
|---|---|---|---|
| `asignatura` | `área`, `materia` | Ficha → asignatura (columna del hub) | texto, ≤ 80 |
| `grupo` | `curso`, `clase` | Ficha → grupo | texto, ≤ 40 («3.º A») |
| `fecha` | — | Ficha → fecha prevista (orden del hub) | **`AAAA-MM-DD`**. También `DD/MM/AAAA`. Sin año se descarta. |
| `hora` | — | Notas de la sesión | «10:00» |
| `unidad` | `ud`, `situación`, `sda` | Ficha → unidad | texto, ≤ 120 |
| `objetivos` | `objetivo` | Notas de la sesión | lista `- ` o una línea separada por `;` |
| `criterios` | `criterio` | Notas de la sesión | texto |

La fecha de la cabecera es la buena. El `Lun 15/09` del título es solo una
etiqueta para las personas: no lleva año y Pasos no lo adivina.

## 3. Pasos

Cada paso es una casilla `- [ ]`. Formato recomendado:

```
- [ ] **Etiqueta corta (duración)** {picto: término-o-id} — explicación larga
```

- **Etiqueta en negrita**: 1 a 4 palabras, es el título de la tarjeta. Si la
  negrita es solo «Apertura», «Núcleo» o «Cierre», el título se toma de la
  explicación.
- **Duración** entre paréntesis: `(2 min)`, `(1-2 min)`, `(30 s)`. Se usa la
  cota superior.
- **Explicación** tras `—` (también vale `–` o `-`): va a la descripción.
- Las fases se abren con `### Núcleo` / `### Cierre`, o con una negrita que
  empiece por «Cierre» dentro de la lista.

### 3.1 Bloque pedagógico (sub-puntos)

Debajo del paso, con sangría, `- clave: valor`. Rellenan los campos de la
tarea que ya usa el seguimiento pedagógico:

| Sub-punto | Sinónimos | Campo de la tarea |
|---|---|---|
| `objetivo:` | — | `objective` |
| `apoyo:` | `apoyos`, `ayuda` | `supportText` |
| `evidencia:` | `evidencias` | `expectedEvidence` |
| `siguiente:` | `después` | `nextStep` |

Un sub-punto con otra clave se ignora. Una línea sin sangría no es sub-punto.

### 3.2 Pictogramas: `{picto: …}`

La marca puede ir en cualquier punto de la línea; se elimina del título.

| Forma | Efecto |
|---|---|
| sin marca | Pasos busca en ARASAAC con la **etiqueta en negrita** depurada (hasta 3 palabras con carga) |
| `{picto: equilibrio}` | Busca **ese término** en ARASAAC, no la etiqueta |
| `{picto: 6456}` | Usa el pictograma **ID 6456** sin buscar: resultado exacto y reproducible |
| `{picto: 6456, 2345}` | Secuencia de varios pictogramas, en ese orden |

Reglas del término (lo que hace que el pictograma sea el bueno):

1. **Una o dos palabras** en castellano, sin artículos ni adjetivos.
2. **Verbo en infinitivo** para acciones (`correr`, `saltar`, `recoger`,
   `escuchar`, `escribir`) o **sustantivo concreto** para objetos y lugares
   (`pelota`, `banco`, `gimnasio`, `semáforo`).
3. Nada abstracto ni metafórico: `anticipación`, `autorregulación`,
   `transición` no tienen pictograma útil. Elige lo que se **ve**: `calendario`,
   `relajarse`, `después`.
4. Si conoces el ID de ARASAAC, úsalo: es la única forma garantizada. Los IDs
   se comprueban en `https://arasaac.org/pictograms/search/<término>` y la
   imagen es `https://static.arasaac.org/pictograms/<id>/<id>_500.png`.

## 4. Prompt para los agentes

Copiar tal cual, pegar la programación donde se indica:

```
Actúa como maestro/a de Primaria. A partir de esta programación: [PEGAR PROGRAMACIÓN],
genera UNA sesión en Markdown siguiendo EXACTAMENTE la plantilla de sesión de Pasos v2.

Reglas obligatorias:
1. Empieza con una cabecera YAML entre dos líneas `---` con: asignatura, grupo, fecha
   (formato AAAA-MM-DD, con año), hora, unidad, objetivos (lista con `- `) y criterios.
2. Después un título `# Día DD/MM · HH:MM · Título de la sesión`.
3. Sección `## Secuencia`, con la fase Apertura primero, `### Núcleo` y luego el cierre
   marcado con una negrita que empiece por «Cierre».
4. Cada paso es `- [ ] **Etiqueta corta (N min)** {picto: término} — explicación`.
   La etiqueta tiene de 1 a 4 palabras y es lo que se lee en la tarjeta.
5. El término de {picto: …} es UNA o DOS palabras en castellano: verbo en infinitivo
   (correr, saltar, recoger, escuchar) o sustantivo concreto (pelota, banco, semáforo).
   Nunca abstracciones. Si sabes el ID de ARASAAC, pon el número en vez del término.
6. Debajo de cada paso del Núcleo añade, con sangría de dos espacios, los sub-puntos
   `- objetivo:`, `- apoyo:` (medida de accesibilidad o DUA), `- evidencia:` (qué
   observa o recoge el docente) y, si procede, `- siguiente:`.
7. Sección `## Accesibilidad` con 2-4 casillas y `## Notas` con lo que se califica.
8. Duración total coherente con la hora de la sesión. Sin numeración, sin tablas,
   sin texto fuera de la estructura. Devuelve solo el Markdown.
```

## 5. Comprobar un archivo

Pégalo en el Asistente Mágico: la vista previa muestra las fases y los pasos
antes de crear nada. Si la cabecera no aparece en la ficha del tablero, hay un
error de formato (lo más frecuente: la fecha sin año, o la cabecera sin la
segunda línea `---`).
