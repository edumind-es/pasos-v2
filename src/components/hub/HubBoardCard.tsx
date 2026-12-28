/*
 * Tarjeta de un tablero dentro de un área del hub: se arrastra a otra área,
 * cambia su fecha prevista, se abre, se quita del área o se elimina.
 */
import { useDraggable } from '@dnd-kit/core';
import { ArrowRight, CalendarDays, FolderMinus, GripVertical, Trash2 } from 'lucide-react';
import type { Board } from '../../store/types';
import { formatScheduledFor } from '../../utils/boardMeta';
import { scheduleStatus } from '../../utils/hubAula';
import { KebabMenu } from '../KebabMenu';

const STATUS_LABEL: Record<ReturnType<typeof scheduleStatus>, { text: string; className: string }> = {
    hoy: { text: 'Hoy', className: 'border-mint/40 bg-mint/10 text-mint' },
    pasada: { text: 'Pasada', className: 'border-line text-sub' },
    proxima: { text: 'Próxima', className: 'border-sky/40 bg-sky/10 text-sky' },
    'sin-fecha': { text: 'Sin fecha', className: 'border-dashed border-line/60 text-sub/70' },
};

interface Props {
    board: Board;
    today: string;
    /** `false` en «Sin asignatura»: no hay área de la que quitarlo. */
    inArea: boolean;
    onOpen: () => void;
    onChangeDate: (value: string) => void;
    onRemoveFromArea: () => void;
    onDelete: () => void;
}

export function HubBoardCard({ board, today, inArea, onOpen, onChangeDate, onRemoveFromArea, onDelete }: Props) {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: board.id, data: { board } });
    const status = STATUS_LABEL[scheduleStatus(board.meta?.scheduledFor, today)];
    const style = transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined;
    const taskCount = board.tasks.length;

    return (
        <article
            ref={setNodeRef}
            style={style}
            data-testid="hub-board"
            className={`rounded-2xl border border-lme-border bg-lme-surface p-3 ${isDragging ? 'relative z-10 opacity-70 shadow-2xl' : ''}`}
        >
            <div className="flex items-start gap-2">
                <button
                    type="button"
                    {...attributes}
                    {...listeners}
                    aria-label={`Arrastrar ${board.title} a otra área`}
                    className="mt-0.5 shrink-0 cursor-grab touch-none rounded-md p-1 text-sub hover:text-ink active:cursor-grabbing"
                >
                    <GripVertical className="h-4 w-4" />
                </button>
                <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold text-ink" title={board.title}>{board.title}</h3>
                    <p className="mt-0.5 text-xs text-sub">
                        {[board.meta?.group, board.meta?.unit].filter(Boolean).join(' · ') || 'Sin grupo ni unidad'}
                        {' · '}{taskCount} {taskCount === 1 ? 'tarea' : 'tareas'}
                    </p>
                </div>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.className}`}>
                    {status.text}
                </span>
                <KebabMenu
                    ariaLabel={`Acciones de ${board.title}`}
                    items={[
                        ...(inArea ? [{ label: 'Quitar del área', icon: <FolderMinus className="h-4 w-4" />, onClick: onRemoveFromArea }] : []),
                        { label: 'Eliminar tablero', icon: <Trash2 className="h-4 w-4" />, danger: true, onClick: onDelete },
                    ]}
                />
            </div>
            <div className="mt-2 flex items-center gap-2">
                <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-sub">
                    <CalendarDays className="h-4 w-4 shrink-0" />
                    <span className="sr-only">Fecha prevista de {board.title}</span>
                    <input
                        type="date"
                        value={board.meta?.scheduledFor ?? ''}
                        onChange={(event) => onChangeDate(event.target.value)}
                        className="w-full min-w-0 rounded-lg border border-line bg-black/20 px-2 py-1 text-xs text-ink focus:border-sky focus:outline-none"
                    />
                </label>
                <span className="hidden text-xs text-sub sm:inline">{formatScheduledFor(board.meta?.scheduledFor)}</span>
                <button
                    type="button"
                    onClick={onOpen}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky/30 bg-sky/10 px-3 py-1.5 text-xs font-bold text-sky transition-colors hover:bg-sky/20"
                >
                    Abrir <ArrowRight className="h-3.5 w-3.5" />
                </button>
            </div>
        </article>
    );
}
