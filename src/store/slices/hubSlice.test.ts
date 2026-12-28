import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../boardStore';
import type { Board } from '../types';

function tablero(id: string, subject?: string): Board {
    return { id, title: id, ownerId: 'local-user', columns: [], tasks: [], createdAt: 1, meta: subject ? { subject } : undefined };
}

describe('hubSlice', () => {
    beforeEach(() => {
        useStore.setState({ currentUser: null, hubByUser: {}, boards: [tablero('b1', 'Lengua'), tablero('b2', 'lengua'), tablero('b3')] });
    });

    it('crea el área al momento, sin repetir y con color de la paleta', () => {
        const s = useStore.getState();
        const area = s.addHubArea('  Lengua ');
        expect(area?.name).toBe('Lengua');
        expect(area?.color).toMatch(/^#[0-9a-f]{6}$/);
        expect(s.addHubArea('LENGUA')?.id).toBe(area?.id);
        expect(s.addHubArea('   ')).toBeUndefined();
        expect(useStore.getState().getHubConfig().areas).toHaveLength(1);
    });

    it('renombrar arrastra la asignatura de los tableros; eliminar los deja sin asignatura', () => {
        const s = useStore.getState();
        const area = s.addHubArea('Lengua')!;
        s.addHubPeriod({ start: '09:00', end: '09:50' });
        const period = useStore.getState().getHubConfig().periods[0];
        s.setHubSlot(period.id, 1, { areaId: area.id, boardId: 'b1' });

        s.renameHubArea(area.id, 'Lingua');
        expect(useStore.getState().boards.map(b => b.meta?.subject)).toEqual(['Lingua', 'Lingua', undefined]);

        s.removeHubArea(area.id);
        const after = useStore.getState();
        expect(after.boards.map(b => b.meta)).toEqual([undefined, undefined, undefined]);
        expect(after.getHubConfig().areas).toEqual([]);
        expect(after.getHubConfig().slots).toEqual({});
    });

    it('ordena, olvida tableros borrados y guarda por docente', () => {
        const s = useStore.getState();
        const a = s.addHubArea('A')!;
        const b = s.addHubArea('B')!;
        s.moveHubArea(b.id, -1);
        expect(useStore.getState().getHubConfig().areas.map(x => x.id)).toEqual([b.id, a.id]);

        const period = useStore.getState().getHubConfig().periods[0];
        s.setHubSlot(period.id, 2, { areaId: a.id, boardId: 'b3' });
        s.forgetHubBoard('b3');
        expect(useStore.getState().getHubConfig().slots[`${period.id}:2`]).toEqual({ areaId: a.id });

        s.removeHubPeriod(period.id);
        expect(useStore.getState().getHubConfig().slots).toEqual({});

        useStore.setState({ currentUser: { id: 'otra', username: 'otra', role: 'teacher' } });
        expect(useStore.getState().getHubConfig().areas).toEqual([]);
    });

    it('anota la hora de cada cambio del docente, pero no de las áreas derivadas de los tableros', () => {
        const s = useStore.getState();
        expect(s.getHubConfig().updatedAt).toBeUndefined();

        s.ensureHubAreas(['Lengua']);
        expect(useStore.getState().getHubConfig().areas).toHaveLength(1);
        expect(useStore.getState().getHubConfig().updatedAt).toBeUndefined();

        vi.spyOn(Date, 'now').mockReturnValue(1234);
        s.addHubArea('Mates');
        expect(useStore.getState().getHubConfig().updatedAt).toBe(1234);

        vi.spyOn(Date, 'now').mockReturnValue(5678);
        s.addHubArea('Mates'); // ya existe: no cambia nada ni la hora
        expect(useStore.getState().getHubConfig().updatedAt).toBe(1234);

        const area = useStore.getState().getHubConfig().areas[0];
        s.renameHubArea(area.id, 'Lingua');
        expect(useStore.getState().getHubConfig().updatedAt).toBe(5678);
        vi.restoreAllMocks();
    });

    it('replaceHubConfig sustituye el hub de ese docente con lo que llega del servidor', () => {
        useStore.setState({ currentUser: { id: 'u1', username: 'u1', role: 'teacher' } });
        const s = useStore.getState();
        s.addHubArea('Local');
        s.replaceHubConfig('u1', {
            areas: [{ id: 'r1', name: 'Remota', color: '#3f7d99', order: 0 }],
            periods: [{ id: 'p9', start: '10:00', end: '10:50' }],
            slots: { 'p9:3': { areaId: 'r1' } },
            updatedAt: 42,
        });
        const hub = useStore.getState().getHubConfig();
        expect(hub.areas.map(a => a.name)).toEqual(['Remota']);
        expect(hub.slots).toEqual({ 'p9:3': { areaId: 'r1' } });
        expect(hub.updatedAt).toBe(42);
        expect(useStore.getState().hubByUser['local-user']).toBeUndefined();
    });
});
