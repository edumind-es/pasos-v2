import { describe, expect, it } from 'vitest';
import { addDays, formatWeekRange, mondayOf, normalizeHubConfig, resolveWeekBoards, slotKey, weekDates } from './hubAula';
import type { Board } from '../store/types';

const tablero = (id: string, meta: Board['meta'], createdAt = 1): Board => ({ id, title: id, ownerId: 'u', columns: [], tasks: [], createdAt, meta });

// Lunes: Lengua a primera y tercera; Mates a segunda. Martes: Lengua a primera, con tablero fijo.
const config = normalizeHubConfig({
    areas: [{ id: 'L', name: 'Lengua', color: '#e8613f', order: 0 }, { id: 'M', name: 'Mates', color: '#3f7d99', order: 1 }],
    periods: [{ id: 'p1', start: '09:00', end: '09:50' }, { id: 'p2', start: '09:50', end: '10:40' }, { id: 'p3', start: '10:40', end: '11:30' }],
    slots: { 'p1:1': { areaId: 'L' }, 'p2:1': { areaId: 'M' }, 'p3:1': { areaId: 'L' }, 'p1:2': { areaId: 'L', boardId: 'rutina' } },
});

describe('semanas del horario', () => {
    it('calcula el lunes, suma días y nombra la semana', () => {
        expect(mondayOf('2026-10-15')).toBe('2026-10-12'); // jueves → lunes
        expect(mondayOf('2026-10-12')).toBe('2026-10-12');
        expect(addDays('2026-10-30', 3)).toBe('2026-11-02');
        expect(weekDates('2026-10-19').map(d => d.iso)).toEqual(['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23']);
        expect(formatWeekRange('2026-10-19')).toBe('19–23 oct');
        expect(formatWeekRange('2026-11-30')).toBe('30 nov – 4 dic');
    });

    it('coloca los tableros con fecha en las celdas de su área: con hora en su franja, sin hora por orden', () => {
        const boards = [
            tablero('lengua-tarde', { subject: 'Lengua', scheduledFor: '2026-10-19', scheduledTime: '10:45' }, 1),
            tablero('lengua-sin-hora', { subject: 'lengua', scheduledFor: '2026-10-19' }, 2),
            tablero('mates', { subject: 'Mates', scheduledFor: '2026-10-19' }, 3),
            tablero('otra-semana', { subject: 'Lengua', scheduledFor: '2026-10-26' }, 4),
            tablero('rutina', { subject: 'Lengua' }, 5),
        ];
        const semana = resolveWeekBoards(config, boards, '2026-10-19');
        expect(semana.get(slotKey('p3', 1))).toEqual({ board: boards[0], origin: 'fecha' });
        expect(semana.get(slotKey('p1', 1))).toEqual({ board: boards[1], origin: 'fecha' });
        expect(semana.get(slotKey('p2', 1))).toEqual({ board: boards[2], origin: 'fecha' });
        // El tablero fijado se repite cada semana.
        expect(semana.get(slotKey('p1', 2))).toEqual({ board: boards[4], origin: 'fijo' });

        const siguiente = resolveWeekBoards(config, boards, '2026-10-26');
        expect(siguiente.get(slotKey('p1', 1))?.board.id).toBe('otra-semana');
        expect(siguiente.get(slotKey('p3', 1))).toBeUndefined();
        expect(siguiente.get(slotKey('p1', 2))?.board.id).toBe('rutina');
    });

    it('un tablero con fecha sustituye al fijo solo ese día', () => {
        const boards = [
            tablero('rutina', { subject: 'Lengua' }),
            tablero('especial', { subject: 'Lengua', scheduledFor: '2026-10-20' }),
        ];
        expect(resolveWeekBoards(config, boards, '2026-10-19').get(slotKey('p1', 2))?.board.id).toBe('especial');
        expect(resolveWeekBoards(config, boards, '2026-10-26').get(slotKey('p1', 2))?.board.id).toBe('rutina');
    });
});
