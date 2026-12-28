import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ChevronDown, MoreHorizontal } from 'lucide-react';

export type OverflowItem =
    | { kind: 'link'; label: string; icon: React.ReactNode; href: string; active?: boolean }
    | { kind: 'action'; label: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean }
    | { kind: 'heading'; label: string }
    | { kind: 'separator' };

interface Props {
    items: OverflowItem[];
    /** Texto del disparador (oculto en móvil). Sin él, el botón es el «⋯» de siempre. */
    label?: string;
    icon?: React.ReactNode;
    title?: string;
    /** Resalta el disparador (p. ej. menú de vistas con una vista activa). */
    accent?: boolean;
}

/**
 * Menú desplegable de la cabecera. Se dibuja en un portal con posición fija
 * para quedar por encima de cualquier panel.
 */
export function HeaderOverflowMenu({ items, label, icon, title = 'Más opciones', accent = false }: Props) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState<{ top: number; right: number }>({ top: 68, right: 8 });
    const btnRef = useRef<HTMLButtonElement>(null);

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

    const close = () => setOpen(false);

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                onClick={handleOpen}
                className={label
                    ? `h-8 sm:h-9 flex items-center gap-1.5 px-1.5 sm:px-3 rounded-lg border text-sm font-semibold transition-colors ${accent ? 'border-lme-border bg-black/20 text-ink hover:bg-white/5' : 'border-line bg-black/20 text-sub hover:text-ink hover:bg-white/5'}`
                    : 'w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-line bg-black/20 flex items-center justify-center hover:bg-white/5 transition-colors'}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={label ?? title}
                title={title}
            >
                {icon ?? <MoreHorizontal className="w-4 h-4 text-sub" />}
                {label && <span className="hidden lg:inline-block align-middle max-w-[9rem] truncate">{label}</span>}
                {label && <ChevronDown className="w-3 h-3 text-sub hidden lg:inline" />}
            </button>

            {open && createPortal(
                <>
                    {/* Fondo: cierra al hacer clic fuera */}
                    <div className="fixed inset-0" style={{ zIndex: 490 }} onClick={close} />
                    <div
                        className="fixed w-56 bg-lme-surface-alt border border-lme-border rounded-xl shadow-2xl p-1.5 animate-in fade-in zoom-in-95 duration-150"
                        style={{ top: pos.top, right: pos.right, zIndex: 500 }}
                        role="menu"
                    >
                        {items.map((item, i) => {
                            if (item.kind === 'separator') {
                                return <div key={i} className="my-1 border-t border-line/50" />;
                            }
                            if (item.kind === 'heading') {
                                return (
                                    <p key={i} className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-sub select-none">
                                        {item.label}
                                    </p>
                                );
                            }
                            if (item.kind === 'link') {
                                return (
                                    <Link
                                        key={i}
                                        to={item.href}
                                        onClick={close}
                                        aria-current={item.active ? 'page' : undefined}
                                        className={`flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-colors ${item.active ? 'bg-mint/10 text-mint font-bold' : 'text-ink hover:bg-white/5'}`}
                                    >
                                        {item.icon}
                                        {item.label}
                                    </Link>
                                );
                            }
                            return (
                                <button
                                    key={i}
                                    type="button"
                                    onClick={() => { item.onClick(); close(); }}
                                    disabled={item.disabled}
                                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 text-sm text-ink hover:bg-white/5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {item.icon}
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>
                </>,
                document.body
            )}
        </>
    );
}
