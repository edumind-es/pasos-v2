/*
 * Ficha del tablero: utilidades puras para normalizarla y mostrarla.
 * Es la base del hub de aula (agrupar por asignatura, ordenar por fecha).
 */
import type { BoardMeta } from '../store/types';

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function cleanText(value: string | undefined, maxLength: number): string | undefined {
    const text = value?.trim().replace(/\s+/g, ' ');
    if (!text) return undefined;
    return text.slice(0, maxLength);
}

/** ¿Es una fecha ISO «AAAA-MM-DD» real? (rechaza 2026-02-30). */
export function isIsoDate(value: string | undefined): value is string {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * Deja la ficha limpia: sin espacios sobrantes, sin campos vacíos y con la
 * fecha validada. Devuelve `undefined` si no queda nada, para que un tablero
 * sin ficha no arrastre un objeto vacío.
 */
export function normalizeBoardMeta(meta: BoardMeta | undefined | null): BoardMeta | undefined {
    if (!meta) return undefined;
    const clean: BoardMeta = {};
    const subject = cleanText(meta.subject, 80);
    const group = cleanText(meta.group, 40);
    const unit = cleanText(meta.unit, 120);
    const scheduledFor = meta.scheduledFor?.trim();
    const scheduledTime = normalizeClock(meta.scheduledTime);
    if (subject) clean.subject = subject;
    if (group) clean.group = group;
    if (unit) clean.unit = unit;
    if (isIsoDate(scheduledFor)) clean.scheduledFor = scheduledFor;
    if (scheduledTime) clean.scheduledTime = scheduledTime;
    return Object.keys(clean).length > 0 ? clean : undefined;
}

/** «9:00», «09.00» o «9h00» → «09:00»; `undefined` si no es una hora. */
export function normalizeClock(value: string | undefined | null): string | undefined {
    const match = value?.trim().match(/^(\d{1,2})\s*[:.h]\s*(\d{2})$/i);
    if (!match) return undefined;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h > 23 || m > 59) return undefined;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** «lun 6 oct» a partir de «2026-10-06»; vacío si la fecha no vale. */
export function formatScheduledFor(value: string | undefined): string {
    if (!isIsoDate(value)) return '';
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return `${DIAS[date.getUTCDay()]} ${day} ${MESES[month - 1]}`;
}

/** Línea corta para el chip junto al título: «Lengua · 3.º A · lun 6 oct». */
export function formatBoardMeta(meta: BoardMeta | undefined): string {
    const clean = normalizeBoardMeta(meta);
    if (!clean) return '';
    return [clean.subject, clean.group, formatScheduledFor(clean.scheduledFor)]
        .filter(Boolean)
        .join(' · ');
}

/** Orden por fecha prevista: primero las que tienen fecha, de más cercana a más lejana. */
export function compareByScheduledFor(a: BoardMeta | undefined, b: BoardMeta | undefined): number {
    const da = a?.scheduledFor;
    const db = b?.scheduledFor;
    if (da && db) return da.localeCompare(db);
    if (da) return -1;
    if (db) return 1;
    return 0;
}
