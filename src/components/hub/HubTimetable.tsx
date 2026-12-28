/*
 * Horario semanal del hub: franjas editables en filas, lunes a viernes en
 * columnas. La rejilla de áreas es la plantilla que se repite cada semana; el
 * tablero de cada celda se resuelve por fecha, así se puede preparar la semana
 * que viene sin tocar la de hoy. Un tablero fijado sin fecha se repite siempre.
 */
import { useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Pencil, Pin, Plus, Trash2, X } from 'lucide-react';
import type { Board, HubArea, HubConfig, HubPeriod, HubSlot } from '../../store/types';
import {
    HUB_DAYS, addDays, contrastText, findAreaByName, formatWeekRange, mondayOf, resolveWeekBoards,
    slotKey, sortedAreas, sortedPeriods, todayIso, weekDates, type ResolvedSlotBoard,
} from '../../utils/hubAula';

interface Props {
    config: HubConfig;
    boards: Board[];
    /** Fecha de hoy en ISO; se puede fijar en pruebas. */
    today?: string;
    onOpenBoard: (board: Board) => void;
    onSetSlot: (periodId: string, day: number, slot: HubSlot | null) => void;
    /** Pone fecha y hora prevista a un tablero: así ocupa esa celda solo ese día. */
    onScheduleBoard: (board: Board, dateIso: string, period: HubPeriod) => void;
    onAddPeriod: (period: Omit<HubPeriod, 'id'>) => void;
    onUpdatePeriod: (periodId: string, updates: Partial<Omit<HubPeriod, 'id'>>) => void;
    onRemovePeriod: (periodId: string) => void;
}

interface Editing { period: HubPeriod; day: number; dateIso: string; slot: HubSlot; current?: ResolvedSlotBoard }

type BoardMode = 'fecha' | 'fijo';

function formatDay(dateIso: string): string {
    const [, m, d] = dateIso.split('-').map(Number);
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${d} ${meses[m - 1]}`;
}

function SlotDialog({ editing, areas, boards, onSave, onClose }: {
    editing: Editing;
    areas: HubArea[];
    boards: Board[];
    onSave: (slot: HubSlot | null, scheduled: { board: Board } | null) => void;
    onClose: () => void;
}) {
    const [areaId, setAreaId] = useState(editing.slot.areaId ?? '');
    const [boardId, setBoardId] = useState(editing.current?.board.id ?? '');
    const [mode, setMode] = useState<BoardMode>(editing.current?.origin === 'fijo' ? 'fijo' : 'fecha');
    const area = areas.find(a => a.id === areaId);
    // Con área elegida se ofrecen sus tableros; sin área, todos.
    const options = area ? boards.filter(b => findAreaByName(areas, b.meta?.subject)?.id === area.id) : boards;
    const dayName = HUB_DAYS.find(d => d.day === editing.day)?.long ?? '';
    const dayLabel = `${dayName.toLowerCase()} ${formatDay(editing.dateIso)}`;

    const save = () => {
        const cleanArea = areaId || undefined;
        const board = boards.find(b => b.id === boardId);
        if (mode === 'fijo' || !board) {
            // Fijo: el tablero (o ninguno) vale todas las semanas.
            onSave({ areaId: cleanArea, boardId: mode === 'fijo' ? boardId || undefined : editing.slot.boardId }, null);
            return;
        }
        // Por fecha: el tablero recibe la fecha y hora; lo fijado en la celda no se toca.
        onSave({ areaId: cleanArea, boardId: editing.slot.boardId }, { board });
    };

    return (
        <div className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 px-4 backdrop-blur-sm" onClick={onClose}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="hub-slot-title"
                className="glass-panel w-full max-w-md rounded-2xl p-6"
                onClick={(event) => event.stopPropagation()}
            >
                <h2 id="hub-slot-title" className="text-lg font-bold text-ink">
                    {dayName} {formatDay(editing.dateIso)}, {editing.period.start}–{editing.period.end}
                </h2>
                <label className="mt-4 block text-xs font-bold uppercase tracking-wide text-sub" htmlFor="hub-slot-area">Área</label>
                <select
                    id="hub-slot-area"
                    value={areaId}
                    onChange={(event) => { setAreaId(event.target.value); setBoardId(''); }}
                    className="mt-1 w-full rounded-xl border border-line bg-black/20 px-3 py-2 text-sm text-ink focus:border-sky focus:outline-none"
                >
                    <option value="">Sin área</option>
                    {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <label className="mt-4 block text-xs font-bold uppercase tracking-wide text-sub" htmlFor="hub-slot-board">Tablero que se abre</label>
                <select
                    id="hub-slot-board"
                    value={boardId}
                    onChange={(event) => setBoardId(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-black/20 px-3 py-2 text-sm text-ink focus:border-sky focus:outline-none"
                >
                    <option value="">Ninguno</option>
                    {options.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}
                </select>
                {area && options.length === 0 && (
                    <p className="mt-2 text-xs text-sub">Esta área aún no tiene tableros. Añádelos en la pestaña «Áreas».</p>
                )}
                <fieldset className="mt-4">
                    <legend className="text-xs font-bold uppercase tracking-wide text-sub">¿Cuándo?</legend>
                    <label className="mt-2 flex items-start gap-2 text-sm text-ink">
                        <input type="radio" name="hub-slot-mode" value="fecha" checked={mode === 'fecha'} onChange={() => setMode('fecha')} className="mt-1" />
                        <span>Solo el {dayLabel} <span className="block text-xs text-sub">El tablero recibe esa fecha y hora. Así preparas cada semana por separado.</span></span>
                    </label>
                    <label className="mt-2 flex items-start gap-2 text-sm text-ink">
                        <input type="radio" name="hub-slot-mode" value="fijo" checked={mode === 'fijo'} onChange={() => setMode('fijo')} className="mt-1" />
                        <span>Todas las semanas <span className="block text-xs text-sub">Para rutinas: el mismo tablero cada {dayName.toLowerCase()} a esta hora, salvo que ese día haya uno con fecha.</span></span>
                    </label>
                </fieldset>
                <div className="mt-5 flex flex-wrap justify-end gap-3">
                    {(editing.slot.areaId || editing.slot.boardId) && (
                        <button
                            type="button"
                            onClick={() => onSave(null, null)}
                            className="mr-auto inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-medium text-lme-danger transition-colors hover:bg-lme-danger/10"
                        >
                            <X className="h-4 w-4" /> Vaciar
                        </button>
                    )}
                    <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-sub transition-colors hover:text-ink">
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={save}
                        className="rounded-xl bg-sky px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-sky/80"
                    >
                        Guardar
                    </button>
                </div>
            </div>
        </div>
    );
}

export function HubTimetable({ config, boards, today = todayIso(), onOpenBoard, onSetSlot, onScheduleBoard, onAddPeriod, onUpdatePeriod, onRemovePeriod }: Props) {
    const [editing, setEditing] = useState<Editing | null>(null);
    const [editPeriods, setEditPeriods] = useState(false);
    const [weekStart, setWeekStart] = useState(() => mondayOf(today));
    const areas = sortedAreas(config.areas);
    const periods = sortedPeriods(config.periods);
    const areaById = new Map(areas.map(a => [a.id, a]));
    const days = weekDates(weekStart);
    const resolved = useMemo(() => resolveWeekBoards(config, boards, weekStart), [config, boards, weekStart]);
    const isCurrentWeek = weekStart === mondayOf(today);

    const addPeriod = () => {
        const last = periods[periods.length - 1];
        const start = last?.end ?? '09:00';
        const [h, m] = start.split(':').map(Number);
        const endMinutes = Math.min(23 * 60 + 59, h * 60 + m + 50);
        const end = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
        onAddPeriod({ start, end });
    };

    const navClass = 'inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-white/5';

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Semana anterior" className={navClass}>
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <p className="min-w-[9rem] text-center text-sm font-bold text-ink" data-testid="hub-week-label">
                        Semana del {formatWeekRange(weekStart)}
                    </p>
                    <button type="button" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Semana siguiente" className={navClass}>
                        <ChevronRight className="h-4 w-4" />
                    </button>
                    {!isCurrentWeek && (
                        <button type="button" onClick={() => setWeekStart(mondayOf(today))} className={navClass}>Esta semana</button>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => setEditPeriods(v => !v)}
                    aria-expanded={editPeriods}
                    className={navClass}
                >
                    <Clock className="h-4 w-4" /> {editPeriods ? 'Cerrar franjas' : 'Editar franjas'}
                </button>
            </div>
            <p className="text-sm text-sub">
                Pulsa una celda para asignarle un área y el tablero que se abre ese día. Las áreas se repiten cada semana; los tableros van por fecha.
            </p>

            {editPeriods && (
                <div className="rounded-2xl border border-lme-border bg-lme-surface p-4" data-testid="hub-periods-editor">
                    <p className="mb-3 text-xs font-bold uppercase tracking-wide text-sub">Franjas horarias</p>
                    <ul className="space-y-2">
                        {periods.map(period => (
                            <li key={period.id} className="flex flex-wrap items-center gap-2">
                                <label className="text-xs text-sub">
                                    <span className="sr-only">Inicio</span>
                                    <input
                                        type="time"
                                        value={period.start}
                                        onChange={(event) => onUpdatePeriod(period.id, { start: event.target.value })}
                                        className="rounded-lg border border-line bg-black/20 px-2 py-1 text-sm text-ink focus:border-sky focus:outline-none"
                                    />
                                </label>
                                <span className="text-sub">–</span>
                                <label className="text-xs text-sub">
                                    <span className="sr-only">Fin</span>
                                    <input
                                        type="time"
                                        value={period.end}
                                        onChange={(event) => onUpdatePeriod(period.id, { end: event.target.value })}
                                        className="rounded-lg border border-line bg-black/20 px-2 py-1 text-sm text-ink focus:border-sky focus:outline-none"
                                    />
                                </label>
                                <button
                                    type="button"
                                    onClick={() => onRemovePeriod(period.id)}
                                    aria-label={`Quitar franja ${period.start}–${period.end}`}
                                    className="rounded-lg p-1.5 text-sub transition-colors hover:bg-lme-danger/10 hover:text-lme-danger"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </li>
                        ))}
                    </ul>
                    <button
                        type="button"
                        onClick={addPeriod}
                        className="mt-3 inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-white/5"
                    >
                        <Plus className="h-3.5 w-3.5" /> Añadir franja
                    </button>
                </div>
            )}

            {periods.length === 0 ? (
                <div className="rounded-3xl border border-lme-border bg-lme-surface-alt/80 p-8 text-center text-sm text-sub">
                    No hay franjas horarias. Añade la primera con «Editar franjas».
                </div>
            ) : (
                <div className="overflow-x-auto rounded-3xl border border-lme-border bg-lme-surface-alt/80 p-2">
                    <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-1" aria-label="Horario semanal">
                        <thead>
                            <tr>
                                <th scope="col" className="w-24 px-2 py-2 text-left text-xs font-bold uppercase tracking-wide text-sub">Hora</th>
                                {HUB_DAYS.map((d, index) => {
                                    const iso = days[index].iso;
                                    const isToday = iso === today;
                                    return (
                                        <th
                                            key={d.day}
                                            scope="col"
                                            className={`rounded-xl px-2 py-2 text-center text-xs font-bold uppercase tracking-wide ${isToday ? 'bg-mint/15 text-mint' : 'text-sub'}`}
                                        >
                                            {d.long} {formatDay(iso)}{isToday ? ' · hoy' : ''}
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {periods.map(period => (
                                <tr key={period.id}>
                                    <th scope="row" className="px-2 py-1 text-left align-top font-mono text-xs text-sub">
                                        {period.start}<br />{period.end}
                                    </th>
                                    {HUB_DAYS.map((d, index) => {
                                        const iso = days[index].iso;
                                        const isToday = iso === today;
                                        const key = slotKey(period.id, d.day);
                                        const slot = config.slots[key];
                                        const area = slot?.areaId ? areaById.get(slot.areaId) : undefined;
                                        const current = resolved.get(key);
                                        const color = area?.color ?? '#8a8377';
                                        const edit = () => setEditing({ period, day: d.day, dateIso: iso, slot: slot ?? {}, current });
                                        if (!slot) {
                                            return (
                                                <td key={d.day} className="align-top">
                                                    <button
                                                        type="button"
                                                        onClick={edit}
                                                        aria-label={`Asignar ${d.long} ${period.start}`}
                                                        className={`grid min-h-20 h-full w-full place-items-center rounded-xl border border-dashed text-sub transition-colors hover:border-sky hover:text-sky ${isToday ? 'border-mint/40 bg-mint/5' : 'border-line/60'}`}
                                                    >
                                                        <Plus className="h-4 w-4" />
                                                    </button>
                                                </td>
                                            );
                                        }
                                        return (
                                            <td key={d.day} className="align-top">
                                                <div
                                                    data-testid="hub-slot"
                                                    // Altura mínima, no fija: con letra grande el enlace al tablero
                                                    // se salía de la celda y parecía pertenecer a la franja siguiente.
                                                    className="flex min-h-20 h-full flex-col gap-1 overflow-hidden rounded-xl border p-2"
                                                    style={{ borderColor: color, backgroundColor: `${color}22` }}
                                                >
                                                    <div className="flex flex-nowrap items-start gap-1">
                                                        <span
                                                            className="block min-w-0 flex-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-bold"
                                                            style={{ backgroundColor: color, color: contrastText(color) }}
                                                        >
                                                            {area?.name ?? 'Sin área'}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={edit}
                                                            aria-label={`Editar ${d.long} ${period.start}`}
                                                            className="shrink-0 rounded p-0.5 text-sub transition-colors hover:text-ink"
                                                        >
                                                            <Pencil className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                    {current ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => onOpenBoard(current.board)}
                                                            className="mt-auto flex w-full min-w-0 items-center gap-1 text-left text-xs font-semibold text-ink hover:underline"
                                                            aria-label={`Abrir ${current.board.title}`}
                                                            title={current.origin === 'fijo' ? 'Fijado todas las semanas' : `Previsto para el ${formatDay(iso)}`}
                                                        >
                                                            {current.origin === 'fijo' && <Pin className="h-3 w-3 shrink-0 text-sub" aria-label="Todas las semanas" />}
                                                            <span className="truncate">{current.board.title}</span>
                                                            <ArrowRight className="h-3 w-3 shrink-0" />
                                                        </button>
                                                    ) : (
                                                        <span className="mt-auto truncate text-[11px] text-sub">
                                                            {slot.boardId ? 'Tablero eliminado' : 'Sin tablero'}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {editing && (
                <SlotDialog
                    editing={editing}
                    areas={areas}
                    boards={boards}
                    onClose={() => setEditing(null)}
                    onSave={(slot, scheduled) => {
                        onSetSlot(editing.period.id, editing.day, slot);
                        if (scheduled) onScheduleBoard(scheduled.board, editing.dateIso, editing.period);
                        setEditing(null);
                    }}
                />
            )}
        </div>
    );
}
