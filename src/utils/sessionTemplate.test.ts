import { describe, expect, it } from 'vitest';
import {
    buildBoardTitle,
    isSessionTemplate,
    parseFrontmatter,
    parseSessionTemplate,
    sessionToBoard,
} from './sessionTemplate';

// Plantilla real de sesión (la que genera Claude desde la programación).
const PLANTILLA = `# Lun 15/09 · 10:00 · Equilibrios y giros

## Secuencia

- [ ] **Apertura (1-2 min)** — semáforo emocional: cada alumno/a coloca su marcador (rojo/ámbar/verde), sin explicaciones públicas obligatorias
- [ ] **Anticipación visible** — verbalizar/mostrar la secuencia de hoy: qué vamos a hacer, en qué orden, cuánto dura cada parte
- [ ] Recordar que el rincón de autorregulación está disponible durante toda la sesión

### Núcleo

- [ ] Calentamiento con desplazamientos (5 min)
- [ ] Circuito de equilibrios por parejas
- [ ] Recoger el material

- [ ] **Cierre (1-2 min)** — semáforo emocional de cierre (compararlo con el de apertura)
- [ ] Frase de cierre breve, sin comparar resultados ni exponer errores en público
- [ ] Anticipar qué toca después (siguiente sesión)

## Accesibilidad

- [ ] Cuerpo 14-16 pt en todo material impreso/proyectado, alto contraste
- [ ] Nada codificado solo por color

## Notas

Criterio EF 3.2 · se califica
`;

describe('isSessionTemplate', () => {
    it('reconoce la plantilla de sesión', () => {
        expect(isSessionTemplate(PLANTILLA)).toBe(true);
    });

    it('no confunde una lista suelta con una plantilla', () => {
        expect(isSessionTemplate('- Lavarse las manos\n- Secarse')).toBe(false);
    });

    it('exige casillas, no solo el encabezado', () => {
        expect(isSessionTemplate('## Secuencia\n\nTexto libre')).toBe(false);
    });
});

describe('parseSessionTemplate', () => {
    const sesion = parseSessionTemplate(PLANTILLA);

    it('extrae título, fecha y hora del encabezado', () => {
        expect(sesion.title).toBe('Equilibrios y giros');
        expect(sesion.dateLabel).toBe('Lun 15/09');
        expect(sesion.timeLabel).toBe('10:00');
    });

    it('asigna cada paso a su fase', () => {
        const porFase = (fase: string) => sesion.steps.filter(s => s.phase === fase).map(s => s.title);
        expect(porFase('apertura')).toHaveLength(3);
        expect(porFase('nucleo')).toEqual([
            'Calentamiento con desplazamientos (5 min)',
            'Circuito de equilibrios por parejas',
            'Recoger el material',
        ]);
        expect(porFase('cierre')).toHaveLength(3);
    });

    it('separa la etiqueta corta de la explicación larga', () => {
        const anticipacion = sesion.steps[1];
        expect(anticipacion.title).toBe('Anticipación visible');
        expect(anticipacion.detail).toContain('Verbalizar/mostrar la secuencia de hoy');
    });

    it('usa la explicación cuando la negrita es solo el marcador de fase', () => {
        const apertura = sesion.steps[0];
        expect(apertura.title).toBe('Semáforo emocional');
        expect(apertura.detail).toContain('cada alumno/a coloca su marcador');
    });

    it('convierte la duración entre paréntesis en segundos', () => {
        expect(sesion.steps[0].durationSeconds).toBe(120);
        expect(sesion.steps[3].durationSeconds).toBe(300);
        expect(sesion.steps[1].durationSeconds).toBeUndefined();
    });

    it('deriva términos cortos para el pictograma, no la frase entera', () => {
        expect(sesion.steps[0].pictogramTerm).toBe('semáforo emocional');
        expect(sesion.steps[2].pictogramTerm).toBe('recordar rincón autorregulación');
        expect(sesion.steps[5].pictogramTerm).toBe('recoger material');
    });

    it('recoge accesibilidad y notas por separado', () => {
        expect(sesion.reminders).toHaveLength(2);
        expect(sesion.reminders[0]).toContain('Cuerpo 14-16 pt');
        expect(sesion.notes).toBe('Criterio EF 3.2 · se califica');
    });

    it('tolera la plantilla vacía con los huecos sin rellenar', () => {
        const vacia = parseSessionTemplate('# {Día} {Fecha} · {Hora} · {Título de la sesión}\n\n## Secuencia\n\n- [ ] {Paso 1}\n');
        expect(vacia.title).toBe('Sesión');
        expect(vacia.dateLabel).toBeUndefined();
        expect(vacia.steps.map(s => s.title)).toEqual(['Paso 1']);
    });
});

describe('sessionToBoard', () => {
    const sesion = parseSessionTemplate(PLANTILLA);

    it('titula el tablero con la sesión y la fecha', () => {
        expect(buildBoardTitle(sesion)).toBe('Equilibrios y giros — Lun 15/09');
    });

    it('crea una columna por fase más Recordatorios', () => {
        const { board } = sessionToBoard(sesion, 'fases');
        expect(board.columns?.map(c => c.title)).toEqual(['Apertura', 'Núcleo', 'Cierre', 'Recordatorios']);
    });

    it('en kanban deja todos los pasos en Por hacer', () => {
        const { board } = sessionToBoard(sesion, 'kanban');
        const porHacer = board.columns?.find(c => c.title === 'Por hacer');
        const enPorHacer = board.tasks?.filter(t => t.columnId === porHacer?.id);
        expect(board.columns?.map(c => c.title)).toEqual(['Por hacer', 'En proceso', 'Hecho', 'Recordatorios']);
        expect(enPorHacer).toHaveLength(sesion.steps.length);
    });

    it('lleva accesibilidad y notas a Recordatorios, fuera de los pasos', () => {
        const { board } = sessionToBoard(sesion, 'fases');
        const recordatorios = board.columns?.find(c => c.title === 'Recordatorios');
        const tareas = board.tasks?.filter(t => t.columnId === recordatorios?.id) ?? [];
        expect(tareas).toHaveLength(3); // 2 de accesibilidad + 1 de notas
        expect(tareas.at(-1)?.title).toBe('Notas de la sesión');
        expect(tareas.at(-1)?.description).toContain('Lun 15/09 · 10:00');
        expect(tareas.every(t => t.taskType !== 'learning_step')).toBe(true);
    });

    it('asocia el término de pictograma al id real de cada tarea', () => {
        const { board, pictogramTerms } = sessionToBoard(sesion, 'fases');
        const pasos = board.tasks?.filter(t => t.taskType === 'learning_step') ?? [];
        expect(Object.keys(pictogramTerms)).toHaveLength(pasos.length);
        const semaforo = pasos.find(t => t.title === 'Semáforo emocional');
        expect(pictogramTerms[semaforo!.id]).toBe('semáforo emocional');
    });

    it('no deja tareas huérfanas sin columna', () => {
        const { board } = sessionToBoard(sesion, 'fases');
        const ids = new Set(board.columns?.map(c => c.id));
        expect(board.tasks?.every(t => ids.has(t.columnId))).toBe(true);
    });
});

// ---------------------------------------------------------------------------
// Versión 2 de la plantilla: cabecera YAML, bloque pedagógico y pictograma fijo.
// Todo es opcional; la plantilla antigua (arriba) se sigue leyendo igual.
// ---------------------------------------------------------------------------

const PLANTILLA_V2 = `---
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

- [ ] **Semáforo emocional (2 min)** {picto: semáforo} — cada alumno coloca su marcador
  - objetivo: Identificar cómo llego a clase
  - apoyo: Tarjetas de colores en la pared
- [ ] **Anticipación visible** {picto: 6456, 2345} — mostrar la secuencia de hoy

### Núcleo

- [ ] **Circuito de equilibrios (10 min)** — por parejas
  - evidencia: Foto del alumno en el banco sueco
  - siguiente: Añadir el giro
- [ ] Recoger el material {picto: recoger}

- [ ] **Cierre (1-2 min)** — semáforo emocional de cierre

## Notas

Se califica.
`;

describe('parseFrontmatter', () => {
    it('lee la cabecera y la convierte en ficha del tablero', () => {
        const { frontmatter } = parseFrontmatter(PLANTILLA_V2);
        expect(frontmatter.meta).toEqual({
            subject: 'Educación Física',
            group: '3.º A',
            scheduledFor: '2026-10-06',
            scheduledTime: '10:00',
            unit: 'UD 2 · Equilibrios',
        });
        expect(frontmatter.time).toBe('10:00');
        expect(frontmatter.objectives).toEqual([
            'Mantener el equilibrio estático 5 segundos',
            'Respetar el turno en el circuito',
        ]);
        expect(frontmatter.criteria).toBe('CE 3.2');
    });

    it('sin cabecera devuelve el texto intacto y una ficha vacía', () => {
        const { frontmatter, body } = parseFrontmatter(PLANTILLA);
        expect(frontmatter.meta).toBeUndefined();
        expect(frontmatter.objectives).toEqual([]);
        expect(body).toBe(PLANTILLA);
    });

    it('admite la fecha española con año y rechaza la ambigua', () => {
        expect(parseFrontmatter('---\nfecha: 6/10/2026\n---\n# x').frontmatter.meta?.scheduledFor).toBe('2026-10-06');
        expect(parseFrontmatter('---\nfecha: lunes\n---\n# x').frontmatter.meta).toBeUndefined();
        expect(parseFrontmatter('---\nfecha: 06/10\n---\n# x').frontmatter.meta).toBeUndefined();
    });

    it('acepta sinónimos de las claves y objetivos en una línea', () => {
        const { frontmatter } = parseFrontmatter('---\nárea: Lengua\ncurso: 2.º B\nobjetivos: leer; escribir\n---\n# x');
        expect(frontmatter.meta).toEqual({ subject: 'Lengua', group: '2.º B' });
        expect(frontmatter.objectives).toEqual(['leer', 'escribir']);
    });
});

describe('parseSessionTemplate (v2)', () => {
    const session = parseSessionTemplate(PLANTILLA_V2);

    it('no confunde la cabecera con el contenido', () => {
        expect(session.title).toBe('Equilibrios y giros');
        expect(session.steps).toHaveLength(5);
        expect(session.frontmatter.meta?.subject).toBe('Educación Física');
    });

    it('{picto: término} manda sobre la etiqueta en negrita', () => {
        expect(session.steps[0].title).toBe('Semáforo emocional');
        expect(session.steps[0].pictogramTerm).toBe('semáforo');
        expect(session.steps[0].pictogramIds).toBeUndefined();
    });

    it('{picto: id, id} fija los IDs de ARASAAC y no deja rastro en el título', () => {
        expect(session.steps[1].title).toBe('Anticipación visible');
        expect(session.steps[1].pictogramIds).toEqual([6456, 2345]);
        expect(session.steps[1].detail).toBe('Mostrar la secuencia de hoy');
    });

    it('la marca también vale en una línea sin negrita', () => {
        const recoger = session.steps.find(step => step.title === 'Recoger el material');
        expect(recoger?.pictogramTerm).toBe('recoger');
    });

    it('los sub-puntos rellenan el bloque pedagógico del paso', () => {
        expect(session.steps[0].objective).toBe('Identificar cómo llego a clase');
        expect(session.steps[0].supportText).toBe('Tarjetas de colores en la pared');
        expect(session.steps[2].expectedEvidence).toBe('Foto del alumno en el banco sueco');
        expect(session.steps[2].nextStep).toBe('Añadir el giro');
        expect(session.steps[2].objective).toBeUndefined();
    });

    it('la fase sigue funcionando con la cabecera delante', () => {
        expect(session.steps.map(step => step.phase)).toEqual(['apertura', 'apertura', 'nucleo', 'nucleo', 'cierre']);
    });
});

describe('sessionToBoard (v2)', () => {
    const session = parseSessionTemplate(PLANTILLA_V2);
    const { board, pictogramIds } = sessionToBoard(session, 'fases');

    it('pasa la ficha al tablero', () => {
        expect(board.meta).toEqual({
            subject: 'Educación Física',
            group: '3.º A',
            scheduledFor: '2026-10-06',
            scheduledTime: '10:00',
            unit: 'UD 2 · Equilibrios',
        });
    });

    it('copia objetivo, apoyo, evidencia y siguiente a la tarea', () => {
        const semaforo = board.tasks!.find(task => task.title === 'Semáforo emocional')!;
        expect(semaforo.objective).toBe('Identificar cómo llego a clase');
        expect(semaforo.supportText).toBe('Tarjetas de colores en la pared');
        const circuito = board.tasks!.find(task => task.title === 'Circuito de equilibrios')!;
        expect(circuito.expectedEvidence).toBe('Foto del alumno en el banco sueco');
        expect(circuito.nextStep).toBe('Añadir el giro');
    });

    it('asocia los IDs fijados al id real de la tarea', () => {
        const anticipacion = board.tasks!.find(task => task.title === 'Anticipación visible')!;
        expect(pictogramIds[anticipacion.id]).toEqual([6456, 2345]);
        expect(Object.keys(pictogramIds)).toHaveLength(1);
    });

    it('lleva objetivos y criterios a las notas de la sesión', () => {
        const notas = board.tasks!.find(task => task.title === 'Notas de la sesión')!;
        expect(notas.description).toContain('Objetivos:');
        expect(notas.description).toContain('· Respetar el turno en el circuito');
        expect(notas.description).toContain('Criterios: CE 3.2');
        expect(notas.description).toContain('Se califica.');
    });
});
