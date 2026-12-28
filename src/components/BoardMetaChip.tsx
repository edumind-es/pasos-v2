import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays } from 'lucide-react';
import type { Board, BoardMeta } from '../store/boardStore';
import { formatBoardMeta } from '../utils/boardMeta';
import { BoardMetaFields } from './BoardMetaFields';

interface Props {
    board: Board;
    readOnly?: boolean;
    onSave: (meta: BoardMeta | undefined) => void;
}

/**
 * Chip junto al título con la ficha («Lengua · 3.º A · lun 6 oct»). Al
 * pulsarlo se abre un diálogo para editar asignatura, grupo, fecha y unidad.
 */
export function BoardMetaChip({ board, readOnly = false, onSave }: Props) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<BoardMeta>({});
    const summary = formatBoardMeta(board.meta);

    const openDialog = () => {
        setDraft({ ...board.meta });
        setOpen(true);
    };

    const save = () => {
        onSave(draft);
        setOpen(false);
    };

    if (readOnly) {
        return summary ? <span className="hidden sm:inline text-xs text-sub truncate max-w-[220px]">{summary}</span> : null;
    }

    return (
        <>
            <button
                type="button"
                onClick={openDialog}
                title="Ficha del tablero: asignatura, grupo y fecha"
                aria-label={summary ? `Ficha del tablero: ${summary}` : 'Añadir ficha del tablero'}
                className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors truncate max-w-[260px] ${summary ? 'border-line text-sub hover:text-ink' : 'border-dashed border-line/60 text-sub/70 hover:text-ink'}`}
            >
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{summary || 'Asignatura · fecha'}</span>
            </button>

            {open && createPortal(
                <div
                    className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
                    onClick={() => setOpen(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="board-meta-dialog-title"
                        className="glass-panel w-full max-w-lg rounded-3xl p-6"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
                    >
                        <h2 id="board-meta-dialog-title" className="text-xl font-black text-ink">Ficha del tablero</h2>
                        <p className="mt-1 mb-5 text-sm text-sub">
                            Sirve para agrupar los tableros por asignatura y ordenarlos por fecha prevista.
                        </p>
                        <BoardMetaFields value={draft} onChange={setDraft} idPrefix="edit-board-meta" autoFocus />
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="rounded-xl px-4 py-2 text-sm font-medium text-sub transition-colors hover:text-ink"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={save}
                                className="rounded-xl bg-sky px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-sky/80"
                            >
                                Guardar ficha
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
