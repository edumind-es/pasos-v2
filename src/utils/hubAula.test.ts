import { describe, expect, it } from 'vitest';
import type { Board } from '../store/types';
import { SIN_ASIGNATURA, groupBoardsBySubject, scheduleStatus, subjectKey, todayIso } from './hubAula';

function tablero(id: string, meta: Board['meta'], createdAt = 1): Board {
    return { id, title: id, ownerId: 'd', columns: [], tasks: [], createdAt, meta };
}

describe('hubAula', () => {
    it('agrupa por asignatura sin distinguir mayúsculas y deja «Sin asignatura» al final', () => {
        const grupos = groupBoardsBySubject([
            tablero('a', { subject: 'Matemáticas' }),
            tablero('b', undefined),
            tablero('c', { subject: 'lengua' }),
            tablero('d', { subject: 'Lengua ' }),
        ]);
        expect(grupos.map(g => g.subject)).toEqual(['lengua', 'Matemáticas', SIN_ASIGNATURA]);
        expect(grupos[0].boards.map(b => b.id)).toEqual(['c', 'd']);
    });

    it('ordena dentro de la asignatura por fecha, y sin fecha al final por más reciente', () => {
        const grupos = groupBoardsBySubject([
            tablero('viejo', { subject: 'EF' }, 1),
            tablero('nuevo', { subject: 'EF' }, 9),
            tablero('tarde', { subject: 'EF', scheduledFor: '2026-10-13' }),
            tablero('pronto', { subject: 'EF', scheduledFor: '2026-10-06' }),
        ]);
        expect(grupos[0].boards.map(b => b.id)).toEqual(['pronto', 'tarde', 'nuevo', 'viejo']);
    });

    it('clave y estado de fecha', () => {
        expect(subjectKey('  Lengua  ')).toBe('lengua');
        expect(subjectKey(undefined)).toBe('');
        expect(scheduleStatus('2026-10-06', '2026-10-06')).toBe('hoy');
        expect(scheduleStatus('2026-10-05', '2026-10-06')).toBe('pasada');
        expect(scheduleStatus('2026-10-07', '2026-10-06')).toBe('proxima');
        expect(scheduleStatus(undefined, '2026-10-06')).toBe('sin-fecha');
        expect(todayIso(new Date(2026, 9, 4))).toBe('2026-10-04');
    });
});

describe('hubAula: áreas y horario', () => {
    const areas = [
        { id: 'a2', name: 'Matemáticas', color: '#3f7d99', order: 1 },
        { id: 'a1', name: 'Lengua', color: '#e8613f', order: 0 },
    ];

    it('agrupa por área configurada respetando su orden, aunque esté vacía', async () => {
        const { groupBoardsByArea, missingAreaNames } = await import('./hubAula');
        const grupos = groupBoardsByArea(areas, [
            tablero('x', { subject: 'lengua' }),
            tablero('y', { subject: 'Plástica' }),
            tablero('z', undefined),
        ]);
        expect(grupos.map(g => g.label)).toEqual(['Lengua', 'Matemáticas', SIN_ASIGNATURA]);
        expect(grupos[0].boards.map(b => b.id)).toEqual(['x']);
        expect(grupos[1].boards).toEqual([]);
        expect(grupos[2].boards.map(b => b.id)).toEqual(['y', 'z']);
        expect(missingAreaNames(areas, [tablero('y', { subject: ' Plástica ' }), tablero('x', { subject: 'LENGUA' })])).toEqual(['Plástica']);
    });

    it('normaliza la configuración: colores inválidos, franjas rotas y celdas huérfanas', async () => {
        const { normalizeHubConfig, paletteColorFor } = await import('./hubAula');
        const config = normalizeHubConfig({
            areas: [{ id: 'a', name: '  Lengua  ', color: 'rojo', order: 3 }, { id: 'b', name: '', color: '#ffffff', order: 0 }],
            periods: [{ id: 'p', start: '09:00', end: '09:50' }, { id: 'q', start: '25:00', end: '09:50' }],
            slots: { 'p:1': { areaId: 'a', boardId: 'b1' }, 'q:1': { areaId: 'a' }, 'p:6': { areaId: 'a' }, 'p:2': { areaId: 'zz' } },
        });
        expect(config.areas).toEqual([{ id: 'a', name: 'Lengua', color: paletteColorFor(0), order: 0 }]);
        expect(config.periods.map(p => p.id)).toEqual(['p']);
        expect(config.slots).toEqual({ 'p:1': { areaId: 'a', boardId: 'b1' } });
        // Sin franjas guardadas se ofrece el horario por defecto.
        expect(normalizeHubConfig({ areas: [] }).periods.length).toBeGreaterThan(0);
    });

    it('contraste y día lectivo', async () => {
        const { contrastText, todayWeekday, isClock } = await import('./hubAula');
        expect(contrastText('#ffffff')).toBe('#1c1a16');
        expect(contrastText('#3f7d99')).toBe('#ffffff');
        expect(todayWeekday(new Date(2026, 9, 12))).toBe(1);
        expect(todayWeekday(new Date(2026, 9, 11))).toBeNull();
        expect(isClock('09:05')).toBe(true);
        expect(isClock('9:05')).toBe(false);
    });
});
