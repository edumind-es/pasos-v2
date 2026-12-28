import { useState } from 'react';
import { AlertTriangle, Archive } from 'lucide-react';

/** Palabra que hay que teclear para habilitar el borrado. */
export const DELETE_CONFIRM_WORD = 'ELIMINAR';

interface Props {
    /** Tipo de entidad en singular, tal cual aparece en los textos ("tablero" | "organización" | "equipo"). */
    kind: string;
    /** Plural del tipo; si no se indica se añade una «s». */
    kindPlural?: string;
    /** Nombres de lo que se va a eliminar. Varios nombres → un solo paso de confirmación. */
    names: string[];
    /** Explicación de qué ocurre al eliminar (archivado, recuperación…). */
    warning: string;
    /** Si es recuperable (archivado) el aviso no habla de «irreversible». */
    recoverable?: boolean;
    busy?: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

/**
 * Diálogo de borrado seguro: una sola palabra, ELIMINAR, habilita la acción,
 * tanto para un elemento como para una selección de varios. Así el paso de
 * confirmación es idéntico siempre y no hay que teclear títulos largos.
 */
export function ConfirmDeleteDialog({
    kind,
    kindPlural = `${kind}s`,
    names,
    warning,
    recoverable = false,
    busy = false,
    onCancel,
    onConfirm,
}: Props) {
    const [value, setValue] = useState('');
    const confirmed = value.trim().toLocaleUpperCase() === DELETE_CONFIRM_WORD;
    const several = names.length > 1;
    const title = several ? `Eliminar ${names.length} ${kindPlural}` : `Eliminar ${kind}`;

    return (
        <div className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onCancel}>
            <div
                className="w-full max-w-md rounded-2xl border-2 border-lme-danger bg-lme-surface-alt p-6 animate-scale-in"
                role="dialog"
                aria-modal="true"
                aria-labelledby="confirm-delete-title"
                onClick={(e) => e.stopPropagation()}
            >
                <span className="inline-flex items-center gap-1.5 rounded border border-lme-danger px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.09em] text-lme-danger">
                    {recoverable ? <Archive className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                    {recoverable ? 'Se archiva, recuperable' : 'Acción irreversible'}
                </span>
                <h3 id="confirm-delete-title" className="mt-3 text-xl font-black text-ink">{title}</h3>

                {several ? (
                    <ul className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-lme-border bg-black/20 px-3 py-2 text-sm leading-6 text-ink">
                        {names.map((name, index) => (
                            <li key={`${name}-${index}`} className="truncate">· {name}</li>
                        ))}
                    </ul>
                ) : (
                    <p className="mt-2 text-sm leading-6 text-sub">
                        Vas a eliminar <b className="text-ink">{names[0]}</b>.
                    </p>
                )}

                <div className="mt-3 border-l-[3px] border-lme-danger bg-lme-danger/10 px-3 py-2.5 text-sm leading-6 text-ink">
                    {warning}
                </div>

                <label htmlFor="confirm-delete-input" className="mt-4 block font-mono text-[11px] uppercase tracking-wide text-sub">
                    Escribe <span className="text-lme-danger">{DELETE_CONFIRM_WORD}</span> para confirmar
                </label>
                <input
                    id="confirm-delete-input"
                    type="text"
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && confirmed && !busy) onConfirm(); }}
                    placeholder={DELETE_CONFIRM_WORD}
                    className="mt-1.5 w-full rounded-lg border border-lme-border bg-lme-background px-3 py-2.5 font-mono text-sm uppercase text-ink focus:border-lme-danger focus:outline-none"
                />

                <div className="mt-5 flex gap-3">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={busy}
                        className="flex-1 rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-white/5 disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={!confirmed || busy}
                        className="flex-1 rounded-lg border border-lme-danger px-4 py-2.5 text-sm font-bold text-lme-danger transition-colors hover:bg-lme-danger hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        {busy ? 'Eliminando…' : several ? `Eliminar ${names.length}` : 'Eliminar'}
                    </button>
                </div>
            </div>
        </div>
    );
}
