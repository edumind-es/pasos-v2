import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Lock, RefreshCw, Share2, Users, X } from 'lucide-react';
import {
    buildShareUrl,
    DEFAULT_SHARE_TTL_HOURS,
    SHARE_TTL_OPTIONS,
    type ShareCopyTarget,
} from '../hooks/useShareBoard';

interface Props {
    isSharing: boolean;
    shareCode: string | null;
    shareError: string | null;
    shareExpiresAt: string | null;
    copied: ShareCopyTarget | null;
    /** Sin cuenta Pro no hay código que funcione fuera de este navegador. */
    requiresPro?: boolean;
    /** Accesos registrados al enlace y alumnado activo (seguimiento Pro). */
    accessCount?: number | null;
    learnerCount?: number | null;
    onCopy: (target: ShareCopyTarget) => void;
    onRegenerate: (ttlHours: number) => void;
    onClose: () => void;
    /** Cierra la sesión local y lleva al acceso Pro. */
    onGoPro?: () => void;
}

function formatExpiry(value: string | null): string | null {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

/**
 * Único panel de «Compartir con la clase»: código para dictar, QR para
 * proyectar, enlace directo, caducidad y accesos. Todo lo que el docente
 * necesita con la clase delante, en un solo sitio.
 */
export function BoardShareModal({
    isSharing,
    shareCode,
    shareError,
    shareExpiresAt,
    copied,
    requiresPro = false,
    accessCount = null,
    learnerCount = null,
    onCopy,
    onRegenerate,
    onClose,
    onGoPro,
}: Props) {
    const [qr, setQr] = useState<{ code: string; url: string } | null>(null);
    const [ttlHours, setTtlHours] = useState(DEFAULT_SHARE_TTL_HOURS);

    // El QR se dibuja en el navegador a partir del enlace directo.
    useEffect(() => {
        if (!shareCode) return undefined;
        let cancelled = false;
        import('qrcode')
            .then(({ default: QRCode }) => QRCode.toDataURL(buildShareUrl(shareCode), {
                width: 320,
                margin: 1,
                color: { dark: '#111111', light: '#ffffff' },
            }))
            .then((url) => { if (!cancelled) setQr({ code: shareCode, url }); })
            .catch(() => { /* sin QR se sigue pudiendo dictar el código */ });
        return () => { cancelled = true; };
    }, [shareCode]);

    const expiry = formatExpiry(shareExpiresAt);
    const qrReady = qr && qr.code === shareCode ? qr.url : null;

    if (requiresPro) {
        return (
            <div className="fixed inset-0 z-dropdown flex items-center justify-center bg-black/50 backdrop-blur-sm">
                <div className="glass-panel p-8 rounded-2xl max-w-md w-full mx-4 animate-scale-in" role="dialog" aria-modal="true" aria-labelledby="share-pro-title">
                    <div className="text-center mb-6">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-mint/20 flex items-center justify-center">
                            <Lock className="w-8 h-8 text-mint" />
                        </div>
                        <h2 id="share-pro-title" className="text-xl font-bold text-ink mb-2">Compartir con la clase</h2>
                        <p className="text-sub text-sm leading-6">
                            Para que tu alumnado abra el tablero desde sus tabletas u ordenadores hace falta una
                            <strong className="text-ink"> cuenta Pro de EDUmind, gratuita</strong>. El código se guarda en el servidor
                            y funciona en cualquier dispositivo mientras esté vigente.
                        </p>
                    </div>

                    <div className="rounded-xl border border-lme-border bg-black/20 p-4 text-sm text-sub leading-6">
                        <p className="font-semibold text-ink">Qué pasa con tus tableros locales</p>
                        <p className="mt-1">Siguen guardados en este navegador. Al entrar con la cuenta Pro podrás volver a este espacio local cuando quieras.</p>
                    </div>

                    {onGoPro && (
                        <button
                            type="button"
                            onClick={onGoPro}
                            className="w-full mt-4 py-3 px-4 rounded-xl font-bold flex items-center justify-center gap-2 bg-mint text-bg0 hover:bg-mint/90 transition-colors"
                        >
                            Entrar con EDUmind Pro (gratis)
                        </button>
                    )}

                    <button
                        onClick={onClose}
                        className="w-full mt-3 py-2 text-sub hover:text-ink text-sm transition-colors"
                    >
                        Ahora no
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-dropdown flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div
                className="glass-panel rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto animate-scale-in"
                role="dialog"
                aria-modal="true"
                aria-labelledby="share-title"
            >
                <div className="flex items-start justify-between gap-3 px-6 pt-6">
                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-mint/20 flex items-center justify-center shrink-0">
                            <Share2 className="w-5 h-5 text-mint" />
                        </div>
                        <div>
                            <h2 id="share-title" className="text-xl font-bold text-ink">Compartir con la clase</h2>
                            <p className="text-sub text-sm">
                                {isSharing
                                    ? 'Preparando el código...'
                                    : shareError
                                        ? 'No hemos podido generar el código.'
                                        : 'Dicta el código, proyecta el QR o envía el enlace. Sin cuentas ni nombres.'}
                            </p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1 text-sub hover:text-ink transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {shareError && (
                    <div className="mx-6 mt-4 p-3 rounded-lg border border-lme-danger/30 bg-lme-danger/10 text-sm text-lme-danger/80">
                        {shareError}
                    </div>
                )}

                <div className="grid gap-5 px-6 py-6 sm:grid-cols-[1fr_auto]">
                    {/* Código para dictar */}
                    <div className="space-y-4 min-w-0">
                        <div className="bg-lme-surface rounded-xl p-4">
                            <p className="text-xs text-sub mb-2 text-center uppercase tracking-wide">Código para dictar</p>
                            <div className="text-4xl sm:text-5xl font-mono font-bold text-mint text-center tracking-[0.2em]">
                                {isSharing ? '···' : shareCode ?? '----'}
                            </div>
                            <p className="mt-3 text-center text-xs text-sub">
                                El alumnado lo escribe en <span className="font-mono text-ink">{window.location.host}/codigo</span>
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => onCopy('code')}
                                disabled={!shareCode || isSharing}
                                className={`py-2.5 px-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all border ${copied === 'code' ? 'bg-mint text-bg0 border-mint' : 'bg-lme-surface border-lme-border text-ink hover:bg-white/5'} disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                                {copied === 'code' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                                {copied === 'code' ? 'Código copiado' : 'Copiar código'}
                            </button>
                            <button
                                type="button"
                                onClick={() => onCopy('link')}
                                disabled={!shareCode || isSharing}
                                className={`py-2.5 px-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all border ${copied === 'link' ? 'bg-mint text-bg0 border-mint' : 'bg-lme-surface border-lme-border text-ink hover:bg-white/5'} disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                                {copied === 'link' ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                                {copied === 'link' ? 'Enlace copiado' : 'Copiar enlace'}
                            </button>
                        </div>

                        <div className="p-3 bg-black/20 rounded-lg">
                            <p className="text-xs text-sub mb-1">Enlace directo al tablero:</p>
                            <p className="text-xs font-mono text-sky break-all">
                                {shareCode ? buildShareUrl(shareCode) : 'Pendiente de generar'}
                            </p>
                        </div>

                        <div className="rounded-lg border border-lme-border bg-black/10 p-3 text-xs text-sub space-y-1">
                            <p>
                                Válido hasta: <span className="text-ink">{expiry ?? 'pendiente'}</span>
                            </p>
                            {(accessCount !== null || learnerCount !== null) && (
                                <p className="flex items-center gap-1.5">
                                    <Users className="w-3.5 h-3.5" />
                                    {accessCount !== null && <span>{accessCount} acceso{accessCount === 1 ? '' : 's'}</span>}
                                    {accessCount !== null && learnerCount !== null && <span>·</span>}
                                    {learnerCount !== null && <span>{learnerCount} alumno{learnerCount === 1 ? '' : 's'} activo{learnerCount === 1 ? '' : 's'}</span>}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* QR para proyectar */}
                    <div className="flex flex-col items-center gap-2 sm:w-56">
                        <div className="w-full aspect-square rounded-xl bg-white p-2 flex items-center justify-center border border-lme-border">
                            {qrReady ? (
                                <img src={qrReady} alt={`QR del tablero compartido, código ${shareCode}`} className="w-full h-full" />
                            ) : (
                                <p className="text-xs text-center text-neutral-500 px-4">
                                    {isSharing || shareCode ? 'Generando QR…' : 'El QR aparecerá con el código'}
                                </p>
                            )}
                        </div>
                        <p className="text-[11px] text-sub text-center">Proyéctalo en la pizarra: cada alumno lo escanea con su tableta.</p>
                    </div>
                </div>

                {/* Nuevo código con otra duración */}
                <div className="border-t border-lme-border px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                    <label htmlFor="share-ttl" className="text-sm text-sub sm:flex-1">
                        ¿Necesitas otro código? Elige cuánto dura:
                    </label>
                    <select
                        id="share-ttl"
                        value={ttlHours}
                        onChange={(e) => setTtlHours(Number(e.target.value))}
                        className="rounded-lg border border-lme-border bg-lme-background px-3 py-2 text-sm text-ink focus:outline-none focus:border-mint"
                    >
                        {SHARE_TTL_OPTIONS.map(option => (
                            <option key={option.hours} value={option.hours}>{option.label}</option>
                        ))}
                    </select>
                    <button
                        type="button"
                        onClick={() => onRegenerate(ttlHours)}
                        disabled={isSharing}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-white/5 transition-colors disabled:opacity-50"
                    >
                        <RefreshCw className={`w-4 h-4 ${isSharing ? 'animate-spin' : ''}`} />
                        Nuevo código
                    </button>
                </div>
            </div>
        </div>
    );
}
