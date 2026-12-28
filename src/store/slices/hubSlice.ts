/*
 * Slice del hub de aula: áreas con color, horario semanal y qué tablero se
 * abre en cada franja. Se guarda por docente (clave = id de usuario) en el
 * mismo almacenamiento local que el resto del store.
 */
import type { StateCreator } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import type { HubArea, HubConfig, HubPeriod, HubSlot } from '../types';
import type { AppState } from '../boardStore';
import {
    cleanAreaName,
    emptyHubConfig,
    findAreaByName,
    isClock,
    isHexColor,
    normalizeHubConfig,
    paletteColorFor,
    slotKey,
    sortedAreas,
    sortedPeriods,
    subjectKey,
} from '../../utils/hubAula';

export const LOCAL_HUB_OWNER = 'local-user';

export interface HubSlice {
    hubByUser: Record<string, HubConfig>;

    /** Configuración del docente actual (vacía si aún no ha creado nada). */
    getHubConfig: () => HubConfig;
    /** Crea el área si no existe; devuelve la existente o la nueva. */
    addHubArea: (name: string) => HubArea | undefined;
    /** Añade de golpe las asignaturas que ya usan los tableros y aún no son áreas. */
    ensureHubAreas: (names: string[]) => void;
    /** Renombra el área y arrastra consigo la asignatura de sus tableros. */
    renameHubArea: (areaId: string, name: string) => void;
    setHubAreaColor: (areaId: string, color: string) => void;
    /** Quita el área: sus tableros pasan a «Sin asignatura» y sus celdas se vacían. No borra tableros. */
    removeHubArea: (areaId: string) => void;
    moveHubArea: (areaId: string, direction: -1 | 1) => void;
    /** Un tablero borrado deja de estar enlazado desde el horario (la celda conserva el área). */
    forgetHubBoard: (boardId: string) => void;

    setHubSlot: (periodId: string, day: number, slot: HubSlot | null) => void;
    addHubPeriod: (period: Omit<HubPeriod, 'id'>) => void;
    updateHubPeriod: (periodId: string, updates: Partial<Omit<HubPeriod, 'id'>>) => void;
    removeHubPeriod: (periodId: string) => void;

    /** Sustituye el hub de un docente por el que llega del servidor (ya fusionado). */
    replaceHubConfig: (ownerId: string, config: HubConfig) => void;
}

function hubOwner(state: Pick<AppState, 'currentUser'>): string {
    return state.currentUser?.id ?? LOCAL_HUB_OWNER;
}

function readHub(state: Pick<AppState, 'currentUser' | 'hubByUser'>): HubConfig {
    return normalizeHubConfig(state.hubByUser[hubOwner(state)] ?? emptyHubConfig());
}

export const createHubSlice: StateCreator<AppState, [['zustand/persist', unknown]], [], HubSlice> = (set, get) => {
    /** Aplica un cambio sobre la configuración del docente actual. */
    /**
     * Aplica un cambio sobre la configuración del docente actual. Si el cambio
     * es suyo (`stamp`), se anota la hora: es lo que decide qué dispositivo gana.
     */
    const patch = (
        update: (hub: HubConfig, state: AppState) => Partial<AppState> | HubConfig,
        options: { stamp?: boolean } = { stamp: true },
    ) => set(state => {
        const hub = readHub(state);
        const result = update(hub, state);
        if ('areas' in result && 'slots' in result && 'periods' in result) {
            if (result === hub) return {};
            const next = normalizeHubConfig(result as HubConfig);
            if (options.stamp) next.updatedAt = Date.now();
            return { hubByUser: { ...state.hubByUser, [hubOwner(state)]: next } };
        }
        const partial = result as Partial<AppState>;
        if (options.stamp && partial.hubByUser) {
            const owner = hubOwner(state);
            const changed = partial.hubByUser[owner];
            if (changed && changed !== hub) {
                partial.hubByUser = { ...partial.hubByUser, [owner]: { ...changed, updatedAt: Date.now() } };
            }
        }
        return partial;
    });

    return {
        hubByUser: {},

        getHubConfig: () => readHub(get()),

        addHubArea: (name) => {
            const clean = cleanAreaName(name);
            if (!clean) return undefined;
            const existing = findAreaByName(readHub(get()).areas, clean);
            if (existing) return existing;
            const area: HubArea = { id: uuidv4(), name: clean, color: '', order: 0 };
            patch(hub => {
                area.order = hub.areas.length;
                area.color = paletteColorFor(hub.areas.length);
                return { ...hub, areas: [...hub.areas, area] };
            });
            return area;
        },

        ensureHubAreas: (names) => patch(hub => {
            const areas = [...hub.areas];
            for (const raw of names) {
                const clean = cleanAreaName(raw);
                if (!clean || findAreaByName(areas, clean)) continue;
                areas.push({ id: uuidv4(), name: clean, color: paletteColorFor(areas.length), order: areas.length });
            }
            return areas.length === hub.areas.length ? hub : { ...hub, areas };
        }, { stamp: false }),

        renameHubArea: (areaId, name) => patch((hub, state) => {
            const clean = cleanAreaName(name);
            const area = hub.areas.find(a => a.id === areaId);
            if (!clean || !area || clean === area.name) return hub;
            const clash = findAreaByName(hub.areas, clean);
            if (clash && clash.id !== areaId) return hub;
            const oldKey = subjectKey(area.name);
            return {
                hubByUser: {
                    ...state.hubByUser,
                    [hubOwner(state)]: { ...hub, areas: hub.areas.map(a => a.id === areaId ? { ...a, name: clean } : a) },
                },
                boards: state.boards.map(board => (
                    subjectKey(board.meta?.subject) === oldKey
                        ? { ...board, meta: { ...board.meta, subject: clean } }
                        : board
                )),
            };
        }),

        setHubAreaColor: (areaId, color) => patch(hub => {
            if (!isHexColor(color)) return hub;
            return { ...hub, areas: hub.areas.map(a => a.id === areaId ? { ...a, color: color.toLowerCase() } : a) };
        }),

        removeHubArea: (areaId) => patch((hub, state) => {
            const area = hub.areas.find(a => a.id === areaId);
            if (!area) return hub;
            const key = subjectKey(area.name);
            const slots: Record<string, HubSlot> = {};
            for (const [slotId, slot] of Object.entries(hub.slots)) {
                if (slot.areaId !== areaId) slots[slotId] = slot;
            }
            return {
                hubByUser: {
                    ...state.hubByUser,
                    [hubOwner(state)]: {
                        ...hub,
                        areas: sortedAreas(hub.areas.filter(a => a.id !== areaId)).map((a, order) => ({ ...a, order })),
                        slots,
                    },
                },
                boards: state.boards.map(board => {
                    if (subjectKey(board.meta?.subject) !== key) return board;
                    const rest = { ...board.meta };
                    delete rest.subject;
                    return { ...board, meta: Object.keys(rest).length > 0 ? rest : undefined };
                }),
            };
        }),

        moveHubArea: (areaId, direction) => patch(hub => {
            const ordered = sortedAreas(hub.areas);
            const index = ordered.findIndex(a => a.id === areaId);
            const target = index + direction;
            if (index < 0 || target < 0 || target >= ordered.length) return hub;
            [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
            return { ...hub, areas: ordered.map((a, order) => ({ ...a, order })) };
        }),

        forgetHubBoard: (boardId) => patch(hub => {
            const slots: Record<string, HubSlot> = {};
            for (const [key, slot] of Object.entries(hub.slots)) {
                if (slot.boardId !== boardId) slots[key] = slot;
                else if (slot.areaId) slots[key] = { areaId: slot.areaId };
            }
            return { ...hub, slots };
        }),

        setHubSlot: (periodId, day, slot) => patch(hub => {
            const key = slotKey(periodId, day);
            const slots = { ...hub.slots };
            if (!slot || (!slot.areaId && !slot.boardId)) delete slots[key];
            else slots[key] = { ...slot };
            return { ...hub, slots };
        }),

        addHubPeriod: (period) => patch(hub => {
            if (!isClock(period.start) || !isClock(period.end)) return hub;
            return { ...hub, periods: sortedPeriods([...hub.periods, { id: uuidv4(), start: period.start, end: period.end }]) };
        }),

        updateHubPeriod: (periodId, updates) => patch(hub => {
            const periods = hub.periods.map(p => (p.id === periodId ? { ...p, ...updates } : p));
            if (!periods.every(p => isClock(p.start) && isClock(p.end))) return hub;
            return { ...hub, periods: sortedPeriods(periods) };
        }),

        replaceHubConfig: (ownerId, config) => set(state => ({
            hubByUser: { ...state.hubByUser, [ownerId]: normalizeHubConfig(config) },
        })),

        removeHubPeriod: (periodId) => patch(hub => {
            const slots: Record<string, HubSlot> = {};
            for (const [key, slot] of Object.entries(hub.slots)) {
                if (!key.startsWith(`${periodId}:`)) slots[key] = slot;
            }
            return { ...hub, periods: hub.periods.filter(p => p.id !== periodId), slots };
        }),
    };
};
