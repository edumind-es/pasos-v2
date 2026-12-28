/*
 * Selector de color de un área: paleta Cinco Mundos y, si hace falta, un
 * color libre con el selector nativo del navegador.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Palette } from 'lucide-react';
import { HUB_PALETTE, isHexColor } from '../../utils/hubAula';

interface Props {
    areaName: string;
    color: string;
    onChange: (color: string) => void;
}

export function HubColorPicker({ areaName, color, onChange }: Props) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ top: 0, left: 0 });
    const btnRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    const toggle = () => {
        if (!open && btnRef.current) {
            const rect = btnRef.current.getBoundingClientRect();
            setPos({ top: rect.bottom + 6, left: Math.max(8, Math.min(rect.left, window.innerWidth - 232)) });
        }
        setOpen(v => !v);
    };

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                onClick={toggle}
                aria-label={`Cambiar color de ${areaName}`}
                aria-haspopup="dialog"
                aria-expanded={open}
                className="shrink-0 rounded-full transition-transform hover:scale-110"
            >
                {/* El color va en un span interior: el modo e-ink pinta de papel el fondo de todo botón. */}
                <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white/70 shadow-sm" style={{ backgroundColor: color }}>
                    <Palette className="h-3.5 w-3.5 text-white/90 drop-shadow" />
                </span>
            </button>
            {open && createPortal(
                <>
                    <div className="fixed inset-0" style={{ zIndex: 9998 }} onClick={() => setOpen(false)} />
                    <div
                        role="dialog"
                        aria-label={`Color de ${areaName}`}
                        className="fixed w-56 rounded-lg border border-lme-border bg-lme-surface-alt p-3 shadow-2xl"
                        style={{ top: pos.top, left: pos.left, zIndex: 9999 }}
                    >
                        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-sub">Paleta</p>
                        <div className="grid grid-cols-4 gap-2">
                            {HUB_PALETTE.map(item => (
                                <button
                                    key={item.color}
                                    type="button"
                                    title={item.name}
                                    aria-label={item.name}
                                    aria-pressed={item.color === color}
                                    onClick={() => { onChange(item.color); setOpen(false); }}
                                    className="rounded-full transition-transform hover:scale-110"
                                >
                                    <span
                                        className={`block h-9 w-9 rounded-full border-2 ${item.color === color ? 'border-ink' : 'border-transparent'}`}
                                        style={{ backgroundColor: item.color }}
                                    />
                                </button>
                            ))}
                        </div>
                        <label className="mt-3 flex items-center gap-2 text-xs text-sub">
                            <input
                                type="color"
                                value={isHexColor(color) ? color : '#3f7d99'}
                                onChange={(event) => onChange(event.target.value)}
                                aria-label={`Color libre de ${areaName}`}
                                className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent p-0.5"
                            />
                            Otro color
                        </label>
                    </div>
                </>,
                document.body,
            )}
        </>
    );
}
