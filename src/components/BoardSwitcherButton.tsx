import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, LayoutGrid, Plus, Settings2, Trash2, X } from 'lucide-react';
import { useStore, type Board } from '../store/boardStore';

interface Props {
    onCreateBoard: () => void;
    visibleBoards: Board[];
    disabled?: boolean;
    /** Si se indica, el menú permite seleccionar varios tableros y eliminarlos de una vez. */
    onDeleteBoards?: (boards: Board[]) => void;
    /** Qué tableros puede eliminar quien está dentro (propietario). */
    canDeleteBoard?: (board: Board) => boolean;
    /** Texto del botón; por defecto el título del tablero activo o «Mis Tableros». */
    label?: string;
}

export function BoardSwitcherButton({
    onCreateBoard,
    visibleBoards,
    disabled = false,
    onDeleteBoards,
    canDeleteBoard = () => true,
    label,
}: Props) {
    const [open, setOpen] = useState(false);
    const [managing, setManaging] = useState(false);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [pos, setPos] = useState<{ top: number; right: number }>({ top: 68, right: 8 });
    const btnRef = useRef<HTMLButtonElement>(null);
    const { activeBoardId, setActiveBoard } = useStore();

    const handleOpen = () => {
        if (!open && btnRef.current) {
            const rect = btnRef.current.getBoundingClientRect();
            setPos({
                top: rect.bottom + 6,
                right: window.innerWidth - rect.right,
            });
        }
        setOpen(v => !v);
    };

    const close = () => {
        setOpen(false);
        setManaging(false);
        setSelected(new Set());
    };

    const toggleSelected = (boardId: string) => {
        setSelected(current => {
            const next = new Set(current);
            if (next.has(boardId)) next.delete(boardId);
            else next.add(boardId);
            return next;
        });
    };

    const deletable = visibleBoards.filter(canDeleteBoard);
    const selectedBoards = visibleBoards.filter(b => selected.has(b.id));
    const currentBoard = visibleBoards.find(b => b.id === activeBoardId);
    const buttonLabel = label ?? currentBoard?.title ?? 'Mis Tableros';

    return (
        <>
            <button
                ref={btnRef}
                onClick={handleOpen}
                disabled={disabled}
                className="h-8 sm:h-9 flex items-center gap-2 px-1.5 sm:px-3 rounded-lg border border-line hover:bg-white/5 transition-colors text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 min-w-0"
                aria-label={currentBoard ? `Mis Tableros: ${currentBoard.title}` : 'Mis Tableros'}
                title="Mis Tableros: cambiar, crear o eliminar"
                aria-haspopup="menu"
                aria-expanded={open}
            >
                <LayoutGrid className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline-block truncate align-middle max-w-[9rem] lg:max-w-[16rem]">{buttonLabel}</span>
                <ChevronDown className="w-3 h-3 text-sub hidden sm:inline shrink-0" />
            </button>

            {open && createPortal(
                <>
                    <div className="fixed inset-0" style={{ zIndex: 490 }} onClick={close} />
                    <div
                        className="fixed w-72 bg-lme-surface-alt border border-lme-border rounded-xl shadow-2xl p-2 animate-in fade-in zoom-in-95 duration-150"
                        style={{ top: pos.top, right: pos.right, zIndex: 500 }}
                        role="menu"
                    >
                        <div className="flex items-center justify-between px-2 py-1 mb-1">
                            <p className="min-w-0 flex-1 text-xs font-bold text-sub uppercase truncate">
                                {managing ? 'Eliminar tableros' : 'Cambiar Tablero'}
                            </p>
                            {onDeleteBoards && deletable.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => { setManaging(v => !v); setSelected(new Set()); }}
                                    className="ml-2 inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2 py-0.5 text-[11px] font-semibold text-sub hover:text-ink transition-colors"
                                    aria-pressed={managing}
                                >
                                    {managing ? <X className="w-3 h-3" /> : <Settings2 className="w-3 h-3" />}
                                    {managing ? 'Salir' : 'Gestionar'}
                                </button>
                            )}
                        </div>

                        <div className="max-h-64 overflow-y-auto space-y-1 mb-2">
                            {visibleBoards.length === 0 && (
                                <p className="px-3 py-2 text-sm text-sub">Todavía no hay tableros aquí.</p>
                            )}
                            {visibleBoards.map(b => {
                                const isActive = activeBoardId === b.id;
                                if (managing) {
                                    const allowed = canDeleteBoard(b);
                                    return (
                                        <label
                                            key={b.id}
                                            className={`w-full px-3 py-2 text-sm rounded-lg flex items-center gap-3 ${allowed ? 'cursor-pointer hover:bg-white/5 text-ink' : 'opacity-50 text-sub cursor-not-allowed'}`}
                                            title={allowed ? undefined : 'Solo el propietario puede eliminar este tablero'}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selected.has(b.id)}
                                                disabled={!allowed}
                                                onChange={() => toggleSelected(b.id)}
                                                className="accent-lme-danger"
                                            />
                                            <span className="truncate">{b.title}</span>
                                        </label>
                                    );
                                }
                                return (
                                    <button
                                        key={b.id}
                                        onClick={() => { setActiveBoard(b.id); close(); }}
                                        className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center justify-between ${isActive ? 'bg-mint/10 text-mint font-bold' : 'text-ink hover:bg-white/5'}`}
                                    >
                                        <span className="truncate">{b.title}</span>
                                        {isActive && <div className="w-1.5 h-1.5 rounded-full bg-mint" />}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="border-t border-line/50 pt-2">
                            {managing && onDeleteBoards ? (
                                <button
                                    type="button"
                                    disabled={selectedBoards.length === 0}
                                    onClick={() => { onDeleteBoards(selectedBoards); close(); }}
                                    className="w-full text-left px-3 py-2 text-sm text-lme-danger hover:bg-lme-danger/10 rounded-lg flex items-center gap-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    {selectedBoards.length === 0
                                        ? 'Eliminar seleccionados'
                                        : `Eliminar ${selectedBoards.length} tablero${selectedBoards.length === 1 ? '' : 's'}`}
                                </button>
                            ) : (
                                <button
                                    onClick={() => { onCreateBoard(); close(); }}
                                    className="w-full text-left px-3 py-2 text-sm text-sky hover:bg-white/5 rounded-lg flex items-center gap-2 font-medium"
                                >
                                    <Plus className="w-4 h-4" /> Crear Nuevo
                                </button>
                            )}
                        </div>
                    </div>
                </>,
                document.body
            )}
        </>
    );
}
