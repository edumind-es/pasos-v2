import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    autoAssignPictogramsToTasks,
    elegirPorPalabrasClave,
    getBestPictogramMatch,
    pictogramFromId,
    vaciarMemoriaDeBusquedas,
} from './arasaac';
import { RESPUESTAS_ARASAAC } from '../test/arasaacGrabadas';
import type { Pictogram } from '../store/boardStore';

interface Objetivo { id: string; title: string; pictograms?: Pictogram[]; icon?: string }

describe('pictogramas fijados por ID', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('construye la URL fija de ARASAAC sin consultar la API', () => {
        expect(pictogramFromId(6456)).toEqual({
            id: 6456,
            title: 'ARASAAC 6456',
            url: 'https://static.arasaac.org/pictograms/6456/6456_500.png',
        });
    });

    it('con idsFor no busca: usa los IDs tal cual y el primero como icono', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        const tasks: Objetivo[] = [{ id: 't1', title: 'Anticipación visible' }, { id: 't2', title: 'Recoger' }];

        await autoAssignPictogramsToTasks(tasks, {
            idsFor: task => (task.id === 't1' ? [6456, 2345] : undefined),
            termFor: () => undefined,
        });

        expect(tasks[0].pictograms?.map(p => p.id)).toEqual([6456, 2345]);
        expect(tasks[0].icon).toContain('/6456/');
        // La segunda tarea sí busca (y fetch falla a propósito: queda sin pictograma).
        expect(fetchMock).toHaveBeenCalled();
        expect(tasks[1].pictograms).toBeUndefined();
    });
});

/**
 * `fetch` de mentira que contesta con las respuestas grabadas de la API real
 * (sin red). Lo que no está grabado responde 404, como hace `bestsearch`.
 */
function fetchGrabado() {
    const pedidas: string[] = [];
    const mock = vi.fn(async (url: string) => {
        const [, tipo, texto] = /\/es\/(search|bestsearch)\/(.*)$/.exec(url) ?? [];
        const clave = `${tipo}/${decodeURIComponent(texto ?? '')}`;
        pedidas.push(clave);
        const datos = RESPUESTAS_ARASAAC[clave] ?? [];
        return {
            ok: datos.length > 0,
            status: datos.length > 0 ? 200 : 404,
            json: async () => datos,
        };
    });
    vi.stubGlobal('fetch', mock);
    return pedidas;
}

describe('getBestPictogramMatch — búsqueda en cascada', () => {
    beforeEach(() => {
        vaciarMemoriaDeBusquedas();
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('si la frase coincide con una palabra clave, basta una consulta', async () => {
        const pedidas = fetchGrabado();
        const picto = await getBestPictogramMatch('Colgar la mochila');
        expect(picto?.id).toBe(37896);
        expect(picto?.title).toBe('Colgar la mochila');
        expect(pedidas).toEqual(['bestsearch/colgar la mochila']);
    });

    it('quita el «-se» reflexivo y conserva los artículos', async () => {
        const pedidas = fetchGrabado();
        const picto = await getBestPictogramMatch('Lavarse las manos');
        expect(picto?.id).toBe(8975); // «lavar las manos», no «educación física»
        expect(pedidas).toEqual(['bestsearch/lavarse las manos', 'bestsearch/lavar las manos']);
    });

    it('en la búsqueda amplia no coge el primero, sino el que coincide con la frase', async () => {
        const pedidas = fetchGrabado();
        const picto = await getBestPictogramMatch('Beber agua');
        // El primero es «prohibido beber durante el embarazo» (32172).
        expect(RESPUESTAS_ARASAAC['search/Beber agua'][0]._id).toBe(32172);
        expect(picto?.id).toBe(32464); // «agua»
        expect(pedidas).toEqual(['bestsearch/beber agua', 'search/Beber agua']);
    });

    it('prefiere el objeto al verbo ambiguo: «pegamento» y no «pegar/maltratar»', async () => {
        fetchGrabado();
        expect((await getBestPictogramMatch('Pegar con pegamento'))?.id).toBe(37499);
    });

    it('gana la palabra clave que cubre más palabras de la frase', async () => {
        fetchGrabado();
        // «escribir una fecha» (27411) antes que «fecha» o «escribir» sueltas.
        expect((await getBestPictogramMatch('Escribir la fecha'))?.id).toBe(27411);
    });

    it('«Ir al baño» da un baño, no «quedarse solo»', async () => {
        fetchGrabado();
        expect(RESPUESTAS_ARASAAC['search/Ir al baño'][0]._id).toBe(27541);
        expect((await getBestPictogramMatch('Ir al baño'))?.id).toBe(28213);
    });

    it('como último recurso pregunta por la palabra principal; nunca más de 4 consultas', async () => {
        const pedidas = fetchGrabado();
        const picto = await getBestPictogramMatch('Atarse los cordones');
        expect(picto?.id).toBe(15363); // «cordón»
        expect(pedidas).toEqual([
            'bestsearch/atarse los cordones',
            'bestsearch/atar los cordones',
            'search/Atarse los cordones',
            'bestsearch/cordones',
        ]);
    });

    it('si nada coincide de verdad, se queda sin pictograma', async () => {
        const pedidas = fetchGrabado();
        // La búsqueda amplia devuelve cosas, pero ninguna habla de lo que dice la frase.
        RESPUESTAS_ARASAAC['search/Repasar el vocabulario'] = RESPUESTAS_ARASAAC['search/Beber agua'];
        try {
            expect(await getBestPictogramMatch('Repasar el vocabulario')).toBeNull();
            expect(pedidas.length).toBeLessThanOrEqual(4);
        } finally {
            delete RESPUESTAS_ARASAAC['search/Repasar el vocabulario'];
        }
    });

    it('no vuelve a pedir lo que ya ha pedido en la sesión', async () => {
        const pedidas = fetchGrabado();
        await getBestPictogramMatch('Lavarse las manos');
        await getBestPictogramMatch('Lavarse las manos');
        expect(pedidas).toHaveLength(2);
    });

    it('un fallo de red no deja pictograma ni se queda guardado', async () => {
        const fallo = vi.fn(async () => { throw new Error('sin red'); });
        vi.stubGlobal('fetch', fallo);
        expect(await getBestPictogramMatch('Colgar la mochila')).toBeNull();
        const pedidas = fetchGrabado();
        expect((await getBestPictogramMatch('Colgar la mochila'))?.id).toBe(37896);
        expect(pedidas).toEqual(['bestsearch/colgar la mochila']);
    });

    it('un texto vacío o solo con palabras vacías no pregunta nada', async () => {
        const pedidas = fetchGrabado();
        expect(await getBestPictogramMatch('  ')).toBeNull();
        expect(await getBestPictogramMatch('de la')).toBeNull();
        expect(pedidas).toEqual([]);
    });
});

describe('elegirPorPalabrasClave', () => {
    it('descarta las palabras clave con términos ajenos a la frase', () => {
        const resultados = [
            { _id: 1, keywords: [{ keyword: 'prohibido beber durante el embarazo' }] },
            { _id: 2, keywords: [{ keyword: 'beber del biberón' }] },
        ];
        expect(elegirPorPalabrasClave(resultados, 'Beber agua')).toBeNull();
    });

    it('acepta plurales y la forma reflexiva', () => {
        const resultados = [{ _id: 7, keywords: [{ keyword: 'zapato', plural: 'zapatos' }] }];
        expect(elegirPorPalabrasClave(resultados, 'Quitarse los zapatos')?._id).toBe(7);
    });

    it('no confunde «año» con otra palabra al quitar tildes', () => {
        const resultados = [{ _id: 9, keywords: [{ keyword: 'ano' }] }];
        expect(elegirPorPalabrasClave(resultados, 'Cumplir un año')).toBeNull();
    });
});
