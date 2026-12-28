import { afterEach, describe, expect, it, vi } from 'vitest';
import { autoAssignPictogramsToTasks, pictogramFromId } from './arasaac';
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
