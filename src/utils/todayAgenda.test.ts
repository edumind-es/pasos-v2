import { describe, expect, it } from 'vitest';
import { normalizeHubConfig, todayAgenda } from './hubAula';
import type { Board } from '../store/types';

const tablero = (id: string): Board => ({ id, title: id, ownerId: 'u', columns: [], tasks: [], createdAt: 1 });

const config = normalizeHubConfig({
    areas: [{ id: 'a1', name: 'Lengua', color: '#e8613f', order: 0 }],
    periods: [
        { id: 'p2', start: '09:50', end: '10:40' },
        { id: 'p1', start: '09:00', end: '09:50' },
        { id: 'p3', start: '10:40', end: '11:30' },
    ],
    // Jueves (4): primera y tercera franja con algo; la segunda vacía.
    slots: { 'p1:4': { areaId: 'a1', boardId: 'b1' }, 'p3:4': { areaId: 'a1' }, 'p1:1': { areaId: 'a1' } },
});

describe('todayAgenda', () => {
    it('devuelve las franjas de hoy con algo asignado, en orden y marcando la actual', () => {
        const jueves10h = new Date(2026, 9, 15, 10, 0);
        const agenda = todayAgenda(config, [tablero('b1')], jueves10h);
        expect(agenda.map(e => [e.period.id, e.status, e.area?.name, e.board?.id])).toEqual([
            ['p1', 'pasada', 'Lengua', 'b1'],
            ['p3', 'proxima', 'Lengua', undefined],
        ]);
        const jueves9h = new Date(2026, 9, 15, 9, 20);
        expect(todayAgenda(config, [tablero('b1')], jueves9h)[0].status).toBe('ahora');
    });

    it('en fin de semana o sin franjas asignadas no hay agenda', () => {
        expect(todayAgenda(config, [], new Date(2026, 9, 17, 10, 0))).toEqual([]);
        expect(todayAgenda(config, [], new Date(2026, 9, 14, 10, 0))).toEqual([]); // miércoles: nada
    });
});
