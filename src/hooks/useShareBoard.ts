import { useMemo, useState } from 'react';
import type { Board } from '../store/boardStore';
import { saveSharedBoard, getSharedBoards, type SharedBoard } from '../utils/shareCode';
import { createRemoteShare, getApiErrorMessage, syncRemoteBoard } from '../services/pasosApi';
import { logAppEvent } from '../services/appTelemetry';

/** Duraciones que se ofrecen al generar un código. El backend admite de 1 a 720 horas. */
export const SHARE_TTL_OPTIONS: { hours: number; label: string }[] = [
    { hours: 24, label: '1 día' },
    { hours: 168, label: '1 semana' },
    { hours: 720, label: '1 mes' },
];
export const DEFAULT_SHARE_TTL_HOURS = 168;

export type ShareCopyTarget = 'link' | 'code';

/** Enlace que abre el tablero directamente, sin volver a teclear el código. */
export function buildShareUrl(code: string): string {
    return `${window.location.origin}/compartir/${code}`;
}

/** Un código guardado sirve mientras no haya caducado (los locales antiguos no tienen caducidad y se descartan). */
function isUsableShare(share: SharedBoard | undefined): share is SharedBoard & { expiresAt: string } {
    return Boolean(share?.expiresAt && Date.parse(share.expiresAt) > Date.now());
}

/**
 * Estado y acciones para compartir un tablero con el alumnado.
 * Compartir con la clase requiere cuenta Pro (gratuita): el código se resuelve
 * en el servidor y funciona en cualquier dispositivo. Mientras el código vigente
 * no caduque se reutiliza; «Nuevo código» genera otro con la duración elegida.
 */
export function useShareBoard(params: {
    currentBoard: Board | null;
    activeBoardId: string | null;
    isProUser: boolean;
}) {
    const { currentBoard, activeBoardId, isProUser } = params;

    const [showShareModal, setShowShareModal] = useState(false);
    const [shareCode, setShareCode] = useState<string | null>(null);
    const [copied, setCopied] = useState<ShareCopyTarget | null>(null);
    const [isSharing, setIsSharing] = useState(false);
    const [shareError, setShareError] = useState<string | null>(null);
    const [shareExpiresAt, setShareExpiresAt] = useState<string | null>(null);

    // Código ya generado para el tablero activo (si existe y sigue vigente).
    // Se relee solo al cambiar de tablero o al guardar un código nuevo, no en
    // cada render del Kanban.
    const [sharesVersion, setSharesVersion] = useState(0);
    const existingShare = useMemo(
        () => getSharedBoards().find(s => s.boardId === activeBoardId),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- sharesVersion fuerza la relectura
        [activeBoardId, sharesVersion],
    );
    // Sin cuenta Pro no hay código que funcione en los dispositivos del alumnado.
    const requiresPro = !isProUser;

    const createShare = async (ttlHours: number) => {
        if (!currentBoard || !activeBoardId) {
            setShareError('No hay un tablero activo para compartir.');
            return;
        }
        if (currentBoard.contextType === 'team' || currentBoard.contextType === 'organization') {
            setShareError('Los tableros de equipo y claustro no admiten enlaces anónimos todavía. Usa este espacio como coordinación interna.');
            return;
        }
        setIsSharing(true);
        setShareError(null);
        try {
            const remoteBoard = await syncRemoteBoard(currentBoard);
            const remoteShare = await createRemoteShare(remoteBoard.id, ttlHours);
            const shared: SharedBoard = {
                code: remoteShare.code,
                boardId: remoteBoard.id,
                boardTitle: remoteBoard.title,
                createdAt: new Date().toISOString(),
                expiresAt: remoteShare.expires_at,
            };
            saveSharedBoard(shared);
            setSharesVersion(v => v + 1);
            setShareCode(remoteShare.code);
            setShareExpiresAt(remoteShare.expires_at);
            logAppEvent({
                type: 'board_share_created',
                level: 'info',
                message: 'Se generó un código de clase para el tablero.',
                metadata: { source: 'pro', board_id: remoteBoard.id, ttl_hours: ttlHours, context_type: currentBoard.contextType ?? 'personal' },
            });
        } catch (error) {
            const message = getApiErrorMessage(error, 'No se pudo generar el código de clase.');
            setShareError(message);
            logAppEvent({
                type: 'board_share_failed',
                level: 'error',
                message,
                metadata: { source: 'pro' },
            });
        } finally {
            setIsSharing(false);
        }
    };

    const handleShare = async () => {
        setShowShareModal(true);
        setCopied(null);
        setShareError(null);

        if (requiresPro) {
            setShareCode(null);
            setShareExpiresAt(null);
            logAppEvent({
                type: 'board_share_requires_pro',
                level: 'info',
                message: 'Se abrió el aviso de que compartir con la clase requiere cuenta Pro.',
            });
            return;
        }

        if (isUsableShare(existingShare)) {
            setShareCode(existingShare.code);
            setShareExpiresAt(existingShare.expiresAt);
            logAppEvent({
                type: 'board_share_reused',
                level: 'info',
                message: 'Se reutilizó el código de clase vigente del tablero.',
                metadata: { board_id: existingShare.boardId },
            });
            return;
        }

        setShareCode(null);
        setShareExpiresAt(null);
        await createShare(DEFAULT_SHARE_TTL_HOURS);
    };

    /** Genera otro código con la duración elegida; el anterior sigue válido hasta su caducidad. */
    const handleRegenerate = async (ttlHours: number) => {
        setCopied(null);
        await createShare(ttlHours);
    };

    const handleCopy = async (target: ShareCopyTarget) => {
        if (!shareCode) return;
        await navigator.clipboard.writeText(target === 'link' ? buildShareUrl(shareCode) : shareCode);
        setCopied(target);
        setTimeout(() => setCopied(null), 2000);
        logAppEvent({
            type: 'share_link_copied',
            level: 'info',
            message: target === 'link' ? 'Se copió el enlace de clase al portapapeles.' : 'Se copió el código de clase al portapapeles.',
        });
    };

    return {
        showShareModal, setShowShareModal,
        shareCode,
        copied,
        isSharing,
        shareError,
        shareExpiresAt,
        requiresPro,
        handleShare,
        handleRegenerate,
        handleCopy,
    };
}
