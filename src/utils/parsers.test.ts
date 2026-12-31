import { describe, expect, it } from 'vitest';
import { detectInputType, parseInputToBoard } from './parsers';

describe('detectInputType', () => {
    it('reconoce JSON, Markdown y texto plano', () => {
        expect(detectInputType('{"columns":[]}')).toBe('json');
        expect(detectInputType('- Uno\n- Dos')).toBe('markdown');
        expect(detectInputType('Una sola frase larga sin estructura alguna.')).toBe('text');
    });
});

describe('parseInputToBoard con casillas de verificación', () => {
    // Regresión: el grupo opcional de la casilla era codicioso y dejaba
    // como título solo la última palabra de la línea.
    it('conserva el texto completo de la tarea', () => {
        const { board } = parseInputToBoard('## Secuencia\n- [ ] **Apertura** — semáforo emocional de entrada');
        expect(board.tasks?.[0].title).toBe('**Apertura** — semáforo emocional de entrada');
    });

    it('admite casillas marcadas', () => {
        const { board } = parseInputToBoard('## Secuencia\n- [x] Recoger el material');
        expect(board.tasks?.[0].title).toBe('Recoger el material');
    });

    it('trata los encabezados de tercer nivel como columnas, sin almohadillas', () => {
        const { board } = parseInputToBoard('## Secuencia\n- [ ] Uno\n### Núcleo\n- [ ] Dos');
        expect(board.columns?.map(c => c.title)).toEqual(['Secuencia', 'Núcleo']);
        const nucleo = board.columns?.find(c => c.title === 'Núcleo');
        expect(board.tasks?.find(t => t.title === 'Dos')?.columnId).toBe(nucleo?.id);
    });
});

describe('parseInputToBoard con «# Título»', () => {
    const LISTA = '# Rutina de la mañana\n- Colgar la mochila\n- Lavarse las manos\n- Beber agua';

    it('la línea «# Título» da nombre al tablero y no cuenta como paso', () => {
        const { board } = parseInputToBoard(LISTA);
        expect(board.title).toBe('Rutina de la mañana');
        expect(board.tasks?.map(t => t.title)).toEqual(['Colgar la mochila', 'Lavarse las manos', 'Beber agua']);
        // Sin «## Columna», las tres columnas de siempre.
        expect(board.columns?.map(c => c.title)).toEqual(['Por hacer', 'En proceso', 'Terminado']);
    });

    it('sin «# Título» se queda el nombre por defecto', () => {
        const { board } = parseInputToBoard('- Uno\n- Dos');
        expect(board.title).toBe('Nuevo Tablero Importado');
    });

    it('si hay varios «# », manda el primero', () => {
        const { board } = parseInputToBoard('# Primero\n- Uno\n# Segundo\n- Dos');
        expect(board.title).toBe('Primero');
        expect(board.tasks).toHaveLength(2);
    });
});

describe('parseInputToBoard con la copia de seguridad en JSON', () => {
    // La copia que descarga el tablero es { columns, tasks }, sin nombre.
    it('devuelve las mismas columnas y tareas, sin título', () => {
        const copia = {
            columns: [{ id: 'c1', title: 'Por hacer', order: 0 }],
            tasks: [{ id: 't1', columnId: 'c1', title: 'Colgar la mochila', labels: [], createdAt: 1 }],
        };
        const { board, error } = parseInputToBoard(JSON.stringify(copia, null, 2));
        expect(error).toBeUndefined();
        expect(board.columns).toEqual(copia.columns);
        expect(board.tasks).toEqual(copia.tasks);
        expect(board.title).toBeUndefined();
    });

    it('rechaza un JSON que no es un tablero', () => {
        expect(parseInputToBoard('{"hola": 1}').error).toMatch(/JSON inválido/);
    });
});
