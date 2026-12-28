/*
 * Hub de aula: áreas (asignaturas) con color, tableros agrupados por área y
 * horario semanal. Funciones puras; la vista solo las pinta.
 */
import type { Board, HubArea, HubConfig, HubPeriod, HubSlot } from '../store/types';
import { compareByScheduledFor } from './boardMeta';

export const SIN_ASIGNATURA = 'Sin asignatura';

/** Paleta por defecto: Los Cinco Mundos y tres tonos neutros, en orden de reparto. */
export const HUB_PALETTE: readonly { name: string; color: string }[] = [
    { name: 'Terracota', color: '#e8613f' },
    { name: 'Azul', color: '#3f7d99' },
    { name: 'Ámbar', color: '#e8a92e' },
    { name: 'Verde', color: '#6ea94a' },
    { name: 'Violeta', color: '#7b5ea7' },
    { name: 'Teal', color: '#2a7a6d' },
    { name: 'Rosa', color: '#c9627a' },
    { name: 'Gris', color: '#8a8377' },
];

/** Días lectivos: 1 = lunes … 5 = viernes. */
export const HUB_DAYS: readonly { day: number; short: string; long: string }[] = [
    { day: 1, short: 'Lun', long: 'Lunes' },
    { day: 2, short: 'Mar', long: 'Martes' },
    { day: 3, short: 'Mié', long: 'Miércoles' },
    { day: 4, short: 'Jue', long: 'Jueves' },
    { day: 5, short: 'Vie', long: 'Viernes' },
];

/** Horario por defecto de una jornada de Primaria; el docente lo cambia a su gusto. */
export function defaultHubPeriods(): HubPeriod[] {
    return [
        { id: 'p1', start: '09:00', end: '09:50' },
        { id: 'p2', start: '09:50', end: '10:40' },
        { id: 'p3', start: '10:40', end: '11:30' },
        { id: 'p4', start: '12:00', end: '12:50' },
        { id: 'p5', start: '12:50', end: '13:40' },
    ];
}

export function emptyHubConfig(): HubConfig {
    return { areas: [], periods: defaultHubPeriods(), slots: {} };
}

/** Clave de una celda del horario. */
export function slotKey(periodId: string, day: number): string {
    return `${periodId}:${day}`;
}

/** Clave de agrupación: ignora mayúsculas y espacios para que «lengua» y «Lengua» vayan juntas. */
export function subjectKey(subject: string | undefined): string {
    const clean = subject?.trim().replace(/\s+/g, ' ');
    return clean ? clean.toLocaleLowerCase('es') : '';
}

/** Nombre limpio de un área: sin espacios sobrantes y acotado. */
export function cleanAreaName(name: string): string {
    return name.trim().replace(/\s+/g, ' ').slice(0, 80);
}

/** ¿Es un color hexadecimal «#rrggbb»? */
export function isHexColor(value: string | undefined): value is string {
    return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

/** Color de la paleta que toca a la enésima área, en rueda. */
export function paletteColorFor(index: number): string {
    return HUB_PALETTE[((index % HUB_PALETTE.length) + HUB_PALETTE.length) % HUB_PALETTE.length].color;
}

/** Texto legible (tinta o blanco) sobre un color de fondo. */
export function contrastText(color: string): string {
    if (!isHexColor(color)) return '#1c1a16';
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luma > 0.6 ? '#1c1a16' : '#ffffff';
}

function compareBoards(a: Board, b: Board): number {
    const byDate = compareByScheduledFor(a.meta, b.meta);
    if (byDate !== 0) return byDate;
    return b.createdAt - a.createdAt;
}

export function sortedAreas(areas: HubArea[]): HubArea[] {
    return [...areas].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
}

export function findAreaByName(areas: HubArea[], name: string | undefined): HubArea | undefined {
    const key = subjectKey(name);
    if (!key) return undefined;
    return areas.find(area => subjectKey(area.name) === key);
}

/** Asignaturas que aparecen en los tableros pero aún no son áreas del hub. */
export function missingAreaNames(areas: HubArea[], boards: Board[]): string[] {
    const known = new Set(areas.map(area => subjectKey(area.name)));
    const found = new Map<string, string>();
    for (const board of boards) {
        const key = subjectKey(board.meta?.subject);
        if (key && !known.has(key) && !found.has(key)) {
            found.set(key, board.meta!.subject!.trim().replace(/\s+/g, ' '));
        }
    }
    // Alfabético: así la primera adopción deja el hub ordenado como antes.
    return [...found.values()].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
}

export interface AreaGroup {
    /** `undefined` para el grupo «Sin asignatura». */
    area?: HubArea;
    label: string;
    boards: Board[];
}

/**
 * Un grupo por área configurada (en su orden, aunque esté vacía) y, al final,
 * «Sin asignatura» con los tableros que no encajan en ninguna.
 */
export function groupBoardsByArea(areas: HubArea[], boards: Board[]): AreaGroup[] {
    const ordered = sortedAreas(areas);
    const byKey = new Map(ordered.map(area => [subjectKey(area.name), area] as const));
    const buckets = new Map<string, Board[]>(ordered.map(area => [area.id, []]));
    const unassigned: Board[] = [];
    for (const board of boards) {
        const area = byKey.get(subjectKey(board.meta?.subject));
        if (area) buckets.get(area.id)!.push(board);
        else unassigned.push(board);
    }
    const groups: AreaGroup[] = ordered.map(area => ({
        area,
        label: area.name,
        boards: buckets.get(area.id)!.sort(compareBoards),
    }));
    groups.push({ label: SIN_ASIGNATURA, boards: unassigned.sort(compareBoards) });
    return groups;
}

/** Compatibilidad con la versión anterior del hub: agrupa solo por lo escrito en la ficha. */
export interface SubjectGroup {
    subject: string;
    boards: Board[];
}

export function groupBoardsBySubject(boards: Board[]): SubjectGroup[] {
    const groups = new Map<string, SubjectGroup>();
    for (const board of boards) {
        const key = subjectKey(board.meta?.subject);
        const label = key ? board.meta!.subject!.trim().replace(/\s+/g, ' ') : SIN_ASIGNATURA;
        const group = groups.get(key) ?? { subject: label, boards: [] };
        group.boards.push(board);
        groups.set(key, group);
    }
    const named = [...groups.entries()]
        .filter(([key]) => key !== '')
        .map(([, group]) => group)
        .sort((a, b) => a.subject.localeCompare(b.subject, 'es', { sensitivity: 'base' }));
    const unnamed = groups.get('');
    const result = named.map(group => ({ ...group, boards: [...group.boards].sort(compareBoards) }));
    if (unnamed) result.push({ ...unnamed, boards: [...unnamed.boards].sort(compareBoards) });
    return result;
}

/** «Hoy», «Mañana», «Pasada» o «Próxima» según la fecha prevista frente a hoy. */
export function scheduleStatus(scheduledFor: string | undefined, today: string): 'hoy' | 'pasada' | 'proxima' | 'sin-fecha' {
    if (!scheduledFor) return 'sin-fecha';
    if (scheduledFor === today) return 'hoy';
    return scheduledFor < today ? 'pasada' : 'proxima';
}

/** Fecha local de hoy en ISO «AAAA-MM-DD». */
export function todayIso(now: Date = new Date()): string {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/** Día lectivo de hoy (1–5) o `null` en fin de semana. */
export function todayWeekday(now: Date = new Date()): number | null {
    const day = now.getDay();
    return day >= 1 && day <= 5 ? day : null;
}

/** ¿Es una hora «HH:MM» válida? */
export function isClock(value: string): boolean {
    if (!/^\d{2}:\d{2}$/.test(value)) return false;
    const [h, m] = value.split(':').map(Number);
    return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function sortedPeriods(periods: HubPeriod[]): HubPeriod[] {
    return [...periods].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
}

/** Limpia una configuración leída del almacenamiento: colores válidos, franjas válidas, celdas huérfanas fuera. */
export function normalizeHubConfig(config: Partial<HubConfig> | undefined | null): HubConfig {
    const areas = (config?.areas ?? [])
        .filter(area => area && typeof area.id === 'string' && cleanAreaName(area.name ?? ''))
        .map((area, index) => ({
            id: area.id,
            name: cleanAreaName(area.name),
            color: isHexColor(area.color) ? area.color.toLowerCase() : paletteColorFor(index),
            order: Number.isFinite(area.order) ? area.order : index,
        }));
    const periods = (config?.periods ?? [])
        .filter(period => period && typeof period.id === 'string' && isClock(period.start) && isClock(period.end));
    const periodIds = new Set(periods.map(p => p.id));
    const areaIds = new Set(areas.map(a => a.id));
    const slots: Record<string, HubSlot> = {};
    for (const [key, slot] of Object.entries(config?.slots ?? {})) {
        const [periodId, day] = key.split(':');
        if (!periodIds.has(periodId) || !HUB_DAYS.some(d => String(d.day) === day)) continue;
        const clean: HubSlot = {};
        if (slot?.areaId && areaIds.has(slot.areaId)) clean.areaId = slot.areaId;
        if (slot?.boardId) clean.boardId = slot.boardId;
        if (clean.areaId || clean.boardId) slots[key] = clean;
    }
    const normalized: HubConfig = {
        areas: sortedAreas(areas).map((area, order) => ({ ...area, order })),
        periods: config?.periods === undefined ? defaultHubPeriods() : sortedPeriods(periods),
        slots,
    };
    if (typeof config?.updatedAt === 'number' && Number.isFinite(config.updatedAt) && config.updatedAt > 0) {
        normalized.updatedAt = config.updatedAt;
    }
    return normalized;
}

/** ¿El docente ha montado algo en el hub (áreas o celdas), aunque sea de una versión sin marca de tiempo? */
export function hubHasContent(config: HubConfig): boolean {
    return config.areas.length > 0 || Object.keys(config.slots).length > 0;
}

/** Lo que se compara para saber si el hub cambió y hay que subirlo: todo menos la marca de tiempo. */
export function fingerprintHub(config: HubConfig): string {
    return JSON.stringify({ areas: config.areas, periods: config.periods, slots: config.slots });
}

/**
 * Fusión entre el hub local y el del servidor: gana el más reciente. Un hub
 * local sin marca de tiempo (o solo con áreas creadas a partir de los tableros)
 * cede ante cualquier copia del servidor; si el servidor no tiene nada, se
 * queda el local y se marca para subirlo.
 */
export function mergeHubConfigs(local: HubConfig, remote: HubConfig | null): { config: HubConfig; source: 'local' | 'remote' } {
    if (!remote) {
        return { config: local, source: 'local' };
    }
    const remoteAt = remote.updatedAt ?? 0;
    const localAt = local.updatedAt ?? 0;
    if (localAt > remoteAt && hubHasContent(local)) {
        return { config: local, source: 'local' };
    }
    return { config: remote, source: 'remote' };
}

/** Una franja de hoy en la agenda del inicio: qué área toca, qué tablero se abre y si es ahora. */
export interface TodayAgendaEntry {
    period: HubPeriod;
    area?: HubArea;
    board?: Board;
    status: 'pasada' | 'ahora' | 'proxima';
}

function clockToMinutes(value: string): number {
    const [h, m] = value.split(':').map(Number);
    return h * 60 + m;
}

/**
 * Agenda de hoy según el horario: solo las franjas con algo asignado, en
 * orden, marcando la que toca ahora. Vacía en fin de semana o sin horario.
 */
export function todayAgenda(config: HubConfig, boards: Board[], now: Date = new Date()): TodayAgendaEntry[] {
    const day = todayWeekday(now);
    if (day === null) return [];
    const minutes = now.getHours() * 60 + now.getMinutes();
    const areaById = new Map(config.areas.map(a => [a.id, a]));
    const resolved = resolveWeekBoards(config, boards, mondayOf(todayIso(now)));
    const entries: TodayAgendaEntry[] = [];
    for (const period of sortedPeriods(config.periods)) {
        const key = slotKey(period.id, day);
        const slot = config.slots[key];
        if (!slot) continue;
        const start = clockToMinutes(period.start);
        const end = clockToMinutes(period.end);
        const status = minutes < start ? 'proxima' : minutes >= end ? 'pasada' : 'ahora';
        entries.push({
            period,
            area: slot.areaId ? areaById.get(slot.areaId) : undefined,
            board: resolved.get(key)?.board,
            status,
        });
    }
    return entries;
}

// ── Semanas: el horario es una plantilla; los tableros se colocan por fecha ──

/** Fecha ISO local de un `Date`. */
function isoOf(date: Date): string {
    return todayIso(date);
}

/** Lunes (ISO) de la semana a la que pertenece la fecha. */
export function mondayOf(dateIso: string): string {
    const [y, m, d] = dateIso.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const offset = (date.getDay() + 6) % 7; // lunes = 0
    date.setDate(date.getDate() - offset);
    return isoOf(date);
}

/** Suma días a una fecha ISO (negativo para restar). */
export function addDays(dateIso: string, days: number): string {
    const [y, m, d] = dateIso.split('-').map(Number);
    const date = new Date(y, m - 1, d + days);
    return isoOf(date);
}

/** Los cinco días lectivos de la semana que empieza en ese lunes, con su fecha. */
export function weekDates(mondayIso: string): { day: number; iso: string }[] {
    return HUB_DAYS.map(d => ({ day: d.day, iso: addDays(mondayIso, d.day - 1) }));
}

/** «19–23 oct» para la cabecera del horario. */
export function formatWeekRange(mondayIso: string): string {
    const friday = addDays(mondayIso, 4);
    const [, m1, d1] = mondayIso.split('-').map(Number);
    const [, m2, d2] = friday.split('-').map(Number);
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return m1 === m2 ? `${d1}–${d2} ${meses[m1 - 1]}` : `${d1} ${meses[m1 - 1]} – ${d2} ${meses[m2 - 1]}`;
}

/** De dónde sale el tablero de una celda: con fecha para ese día, o fijado para todas las semanas. */
export interface ResolvedSlotBoard {
    board: Board;
    origin: 'fecha' | 'fijo';
}

/**
 * Qué tablero abre cada celda en una semana concreta. Para cada día y área,
 * mandan los tableros con esa fecha prevista: con hora, van a la franja que
 * la contiene; sin hora, se reparten por orden en las franjas del área que
 * quedan libres. Si no hay ninguno con fecha, vale el tablero fijado en la
 * celda (el mismo todas las semanas). Clave: `slotKey(periodId, day)`.
 */
export function resolveWeekBoards(config: HubConfig, boards: Board[], mondayIso: string): Map<string, ResolvedSlotBoard> {
    const result = new Map<string, ResolvedSlotBoard>();
    const periods = sortedPeriods(config.periods);
    const areaById = new Map(config.areas.map(a => [a.id, a]));
    const boardById = new Map(boards.map(b => [b.id, b]));

    for (const { day, iso } of weekDates(mondayIso)) {
        // Celdas del día agrupadas por área, en orden de franja.
        const cellsByArea = new Map<string, { key: string; period: HubPeriod }[]>();
        for (const period of periods) {
            const key = slotKey(period.id, day);
            const slot = config.slots[key];
            if (!slot) continue;
            const area = slot.areaId ? areaById.get(slot.areaId) : undefined;
            const areaKey = subjectKey(area?.name);
            if (!cellsByArea.has(areaKey)) cellsByArea.set(areaKey, []);
            cellsByArea.get(areaKey)!.push({ key, period });
        }

        const dated = boards
            .filter(b => b.meta?.scheduledFor === iso)
            .sort((a, b) => a.createdAt - b.createdAt);

        for (const [areaKey, cells] of cellsByArea) {
            const candidates = dated.filter(b => subjectKey(b.meta?.subject) === areaKey);
            const timed = candidates.filter(b => b.meta?.scheduledTime);
            const untimed = candidates.filter(b => !b.meta?.scheduledTime);
            const free: typeof cells = [];
            for (const cell of cells) {
                const start = clockToMinutes(cell.period.start);
                const end = clockToMinutes(cell.period.end);
                const match = timed.find(b => {
                    const t = clockToMinutes(b.meta!.scheduledTime!);
                    return t >= start && t < end;
                });
                if (match) result.set(cell.key, { board: match, origin: 'fecha' });
                else free.push(cell);
            }
            free.forEach((cell, index) => {
                const board = untimed[index];
                if (board) result.set(cell.key, { board, origin: 'fecha' });
            });
        }

        // Lo fijado en la celda vale cuando nada con fecha lo sustituye.
        for (const period of periods) {
            const key = slotKey(period.id, day);
            const fixedId = config.slots[key]?.boardId;
            if (fixedId && !result.has(key)) {
                const board = boardById.get(fixedId);
                if (board) result.set(key, { board, origin: 'fijo' });
            }
        }
    }
    return result;
}
