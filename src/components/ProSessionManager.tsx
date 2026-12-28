import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, type Board } from '../store/boardStore';
import type { HubConfig } from '../store/types';
import {
    completeSsoLogin,
    getApiErrorMessage,
    getCurrentProUser,
    getRemoteHub,
    listRemoteBoards,
    mapRemoteBoardToLocalBoard,
    mapRemoteHubToLocal,
    putRemoteHub,
    syncRemoteBoard,
} from '../services/pasosApi';
import { emptyHubConfig, fingerprintHub, hubHasContent, mergeHubConfigs, normalizeHubConfig } from '../utils/hubAula';
import { logAppEvent } from '../services/appTelemetry';
import { PasosApiError } from '../services/api/http';
import type { ProSyncFailure } from '../store/slices/workspaceSlice';

function fingerprintBoard(board: Board): string {
    return JSON.stringify({
        title: board.title,
        // El espacio cuenta: pasar un tablero a Aula también debe sincronizarse.
        organizationId: board.organizationId ?? null,
        teamId: board.teamId ?? null,
        contextType: board.contextType ?? null,
        // La ficha también se sincroniza: cambiar la fecha prevista debe subir.
        meta: board.meta ?? null,
        columns: board.columns,
        tasks: board.tasks,
    });
}

/** Hub local del docente tal y como está guardado en este navegador. */
function readLocalHub(userId: string): HubConfig {
    return normalizeHubConfig(useStore.getState().hubByUser[userId] ?? emptyHubConfig());
}

/**
 * Al restaurar la sesión Pro: baja el hub del servidor y se queda con el más
 * reciente. Si el servidor no tiene nada y aquí hay horario, se sube. Devuelve
 * la huella de lo que quedó sincronizado para no volver a subirlo.
 */
async function hydrateHub(userId: string): Promise<string> {
    const local = readLocalHub(userId);
    const remote = mapRemoteHubToLocal(await getRemoteHub());
    const merged = mergeHubConfigs(local, remote);
    if (merged.source === 'remote') {
        useStore.getState().replaceHubConfig(userId, merged.config);
        return fingerprintHub(merged.config);
    }
    if (!hubHasContent(local)) {
        return fingerprintHub(local);
    }
    // Gana el local (o el servidor está vacío): se sube y se guarda con la marca que devuelve.
    const updatedAt = local.updatedAt ?? Date.now();
    const saved = mapRemoteHubToLocal(await putRemoteHub(local, updatedAt)) ?? { ...local, updatedAt };
    useStore.getState().replaceHubConfig(userId, saved);
    return fingerprintHub(saved);
}

/** El hub no debe tumbar la restauración de la sesión: si falla, queda pendiente de subir. */
async function syncHubOnRestore(userId: string): Promise<string | null> {
    try {
        return await hydrateHub(userId);
    } catch (error) {
        logAppEvent({
            type: 'pro_hub_sync_failed',
            level: 'warning',
            message: getApiErrorMessage(error, 'No se pudo cargar el hub de aula del servidor.'),
        });
        return null;
    }
}

export function ProSessionManager() {
    const {
        boards,
        currentUser,
        activeBoardId,
        lastProSyncAt,
        hubByUser,
        login,
        logout,
        mergeBoardsForOwner,
        replaceHubConfig,
        setActiveBoard,
        setProSyncStatus,
        setProSyncFailures,
    } = useStore();
    const [hydratedProUserId, setHydratedProUserId] = useState<string | null>(null);
    const [syncError, setSyncError] = useState<string | null>(null);
    const syncedFingerprintsRef = useRef<Map<string, string>>(new Map());
    // Huella del último hub que el servidor confirmó; `null` hasta hidratar.
    const syncedHubFingerprintRef = useRef<string | null>(null);
    // Tras un 429 la vuelta se repite sola pasado un minuto.
    const [retryTick, setRetryTick] = useState(0);
    const retryTimerRef = useRef<number | null>(null);
    useEffect(() => () => { if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current); }, []);
    const embeddedRestoreAttemptedRef = useRef(false);

    const proBoards = useMemo(() => {
        if (!currentUser || currentUser.mode !== 'pro') return [];
        return boards.filter(board => {
            if (board.remoteRole) {
                return board.remoteRole !== 'viewer';
            }
            return board.ownerId === currentUser.id;
        });
    }, [boards, currentUser]);

    const proBoardEntries = useMemo(() => {
        return proBoards.map(board => ({
            board,
            fingerprint: fingerprintBoard(board),
        }));
    }, [proBoards]);

    const needsHydration = Boolean(
        currentUser
        && currentUser.mode === 'pro'
        && hydratedProUserId !== currentUser.id
    );

    useEffect(() => {
        if (currentUser || embeddedRestoreAttemptedRef.current || typeof window === 'undefined') {
            return;
        }

        const params = new URLSearchParams(window.location.search);
        const isEmbedded = params.get('embed') === '1' || params.get('board') === '1' || window.self !== window.top;
        const hasPasosSessionCookie = document.cookie.split('; ').some(cookie => cookie.startsWith('pasos_csrf='));
        if (!isEmbedded || !hasPasosSessionCookie) {
            return;
        }

        embeddedRestoreAttemptedRef.current = true;
        let cancelled = false;

        void (async () => {
            try {
                const authResponse = await completeSsoLogin();
                if (cancelled) return;

                login(authResponse.user.display_name?.trim() || authResponse.user.email, 'teacher', {
                    mode: 'pro',
                    email: authResponse.user.email,
                    remoteId: authResponse.user.id,
                    workspaceCode: authResponse.user.workspace_code,
                });

                const remoteBoards = await listRemoteBoards();
                if (cancelled) return;

                const localBoards = remoteBoards.map(board => mapRemoteBoardToLocalBoard(board, authResponse.user.id));
                mergeBoardsForOwner(authResponse.user.id, localBoards);
                syncedFingerprintsRef.current = new Map(
                    localBoards.map(board => [board.id, fingerprintBoard(board)])
                );
                syncedHubFingerprintRef.current = await syncHubOnRestore(authResponse.user.id);
                if (cancelled) return;

                const nextState = useStore.getState();
                const activeBoard = nextState.boards.find(board => board.id === nextState.activeBoardId);
                if (!activeBoard || activeBoard.ownerId !== authResponse.user.id) {
                    const firstOwnedBoard = nextState.boards.find(board => board.ownerId === authResponse.user.id);
                    if (firstOwnedBoard) {
                        setActiveBoard(firstOwnedBoard.id);
                    }
                }

                setHydratedProUserId(authResponse.user.id);
                setSyncError(null);
                setProSyncStatus('idle', { at: new Date().toISOString(), error: null });
                logAppEvent({
                    type: 'pro_session_restored_from_board_embed',
                    level: 'info',
                    message: 'La sesion Pro se restauro automaticamente dentro de EDUmind Board.',
                    metadata: { board_count: localBoards.length },
                });
            } catch {
                if (!cancelled) {
                    setProSyncStatus('idle', { at: lastProSyncAt, error: null });
                }
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [currentUser, lastProSyncAt, login, mergeBoardsForOwner, setActiveBoard, setProSyncStatus]);

    useEffect(() => {
        if (!currentUser || currentUser.mode !== 'pro' || !needsHydration) {
            return;
        }

        let cancelled = false;

        void (async () => {
            try {
                const [remoteUser, remoteBoards] = await Promise.all([
                    getCurrentProUser(),
                    listRemoteBoards(),
                ]);
                if (cancelled) return;

                login(remoteUser.display_name?.trim() || remoteUser.email, 'teacher', {
                    mode: 'pro',
                    email: remoteUser.email,
                    remoteId: remoteUser.id,
                    workspaceCode: remoteUser.workspace_code,
                });

                const localBoards = remoteBoards.map(board => mapRemoteBoardToLocalBoard(board, remoteUser.id));
                mergeBoardsForOwner(remoteUser.id, localBoards);
                syncedFingerprintsRef.current = new Map(
                    localBoards.map(board => [board.id, fingerprintBoard(board)])
                );
                syncedHubFingerprintRef.current = await syncHubOnRestore(remoteUser.id);
                if (cancelled) return;

                const nextState = useStore.getState();
                const activeBoard = nextState.boards.find(board => board.id === nextState.activeBoardId);
                if (!activeBoard || activeBoard.ownerId !== remoteUser.id) {
                    const firstOwnedBoard = nextState.boards.find(board => board.ownerId === remoteUser.id);
                    if (firstOwnedBoard) {
                        setActiveBoard(firstOwnedBoard.id);
                    }
                }

                setHydratedProUserId(remoteUser.id);
                setSyncError(null);
                setProSyncStatus('idle', { at: new Date().toISOString(), error: null });
                logAppEvent({
                    type: 'pro_session_restored',
                    level: 'info',
                    message: 'La sesión Pro se restauró y cargó los tableros remotos.',
                    metadata: { board_count: localBoards.length },
                });
            } catch (error) {
                if (cancelled) return;
                syncedFingerprintsRef.current.clear();
                const message = getApiErrorMessage(error, 'La sesion Pro no pudo restaurarse. Vuelve a iniciar sesion.');
                setSyncError(message);
                setProSyncStatus('error', { at: null, error: message });
                logAppEvent({
                    type: 'pro_session_restore_failed',
                    level: 'error',
                    message,
                });
                logout();
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [currentUser, login, logout, mergeBoardsForOwner, needsHydration, setActiveBoard, setProSyncStatus]);

    useEffect(() => {
        if (!currentUser || currentUser.mode !== 'pro' || hydratedProUserId !== currentUser.id) {
            return;
        }

        const pendingBoards = proBoardEntries.filter(({ board, fingerprint }) => (
            syncedFingerprintsRef.current.get(board.id) !== fingerprint
        ));

        if (pendingBoards.length === 0) {
            return;
        }

        let cancelled = false;
        setProSyncStatus('syncing', {
            at: lastProSyncAt,
            error: null,
        });
        const timer = window.setTimeout(() => {
            void (async () => {
                // Cada tablero va por su cuenta: uno que falle no bloquea al resto.
                const failures: ProSyncFailure[] = [];
                for (const { board, fingerprint } of pendingBoards) {
                    try {
                        const remote = await syncRemoteBoard(board, {
                            preferCreate: !syncedFingerprintsRef.current.has(board.id),
                        });
                        if (cancelled) return;
                        syncedFingerprintsRef.current.set(board.id, fingerprint);
                        // Si el servidor lo guardó como personal, el tablero local
                        // se alinea para que los próximos envíos no vuelvan a fallar.
                        if (remote.context_type === 'personal' && (board.organizationId || board.teamId)) {
                            useStore.setState(state => ({
                                boards: state.boards.map(b => (b.id === board.id ? {
                                    ...b,
                                    organizationId: undefined,
                                    teamId: undefined,
                                    contextType: 'personal',
                                    boardType: remote.board_type ?? 'learning_sequence',
                                } : b)),
                            }));
                        }
                    } catch (error) {
                        if (cancelled) return;
                        const status = error instanceof PasosApiError ? error.status : null;
                        failures.push({
                            boardId: board.id,
                            title: board.title,
                            message: status === 429
                                ? 'El servidor pidió esperar; se reintenta en un minuto.'
                                : getApiErrorMessage(error, 'No se pudo sincronizar el tablero con Pasos Pro.'),
                            status,
                        });
                        // Con un 429 no tiene sentido seguir: los demás tableros
                        // fallarían igual. Quedan pendientes y se reintentan luego.
                        if (status === 429) {
                            retryTimerRef.current = window.setTimeout(() => setRetryTick(tick => tick + 1), 60_000);
                            break;
                        }
                    }
                }
                if (cancelled) return;
                // Solo se sustituyen los fallos de los tableros de esta vuelta.
                const retried = new Set(pendingBoards.map(({ board }) => board.id));
                const stillExists = new Set(useStore.getState().boards.map(b => b.id));
                setProSyncFailures([
                    ...useStore.getState().proSyncFailures.filter(f => !retried.has(f.boardId) && stillExists.has(f.boardId)),
                    ...failures,
                ]);
                try {
                    if (failures.length > 0) {
                        throw new Error(failures.map(f => `«${f.title}»: ${f.message}`).join(' · '));
                    }
                    if (!cancelled) {
                        const syncedAt = new Date().toISOString();
                        setSyncError(null);
                        setProSyncStatus('idle', { at: syncedAt, error: null });
                        logAppEvent({
                            type: 'pro_board_sync_success',
                            level: 'info',
                            message: 'Los cambios del tablero se sincronizaron con Pasos Pro.',
                            metadata: { board_count: pendingBoards.length },
                        });
                    }
                } catch (error) {
                    if (cancelled) return;
                    const message = getApiErrorMessage(error, 'No se pudo sincronizar el tablero con Pasos Pro.');
                    setSyncError(message);
                    setProSyncStatus('error', { at: lastProSyncAt, error: message });
                    logAppEvent({
                        type: 'pro_board_sync_failed',
                        level: 'error',
                        message,
                        metadata: { board_count: pendingBoards.length },
                    });
                }
            })();
        }, 900);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [currentUser, hydratedProUserId, lastProSyncAt, proBoardEntries, retryTick, setProSyncFailures, setProSyncStatus]);

    const localHub = currentUser ? hubByUser[currentUser.id] : undefined;
    useEffect(() => {
        if (!currentUser || currentUser.mode !== 'pro' || hydratedProUserId !== currentUser.id) {
            return;
        }
        const userId = currentUser.id;
        const hub = normalizeHubConfig(localHub ?? emptyHubConfig());
        // Sin marca de tiempo no hay cambio del docente que subir (solo áreas derivadas de los tableros).
        if (!hub.updatedAt) return;
        const fingerprint = fingerprintHub(hub);
        if (syncedHubFingerprintRef.current === fingerprint) return;

        let cancelled = false;
        const updatedAt = hub.updatedAt;
        const timer = window.setTimeout(() => {
            void (async () => {
                try {
                    const saved = mapRemoteHubToLocal(await putRemoteHub(hub, updatedAt));
                    if (cancelled) return;
                    // El servidor devuelve el que queda: si otro dispositivo guardó uno más reciente, se adopta.
                    if (saved && (saved.updatedAt ?? 0) > updatedAt) {
                        replaceHubConfig(userId, saved);
                        syncedHubFingerprintRef.current = fingerprintHub(saved);
                    } else {
                        syncedHubFingerprintRef.current = fingerprint;
                    }
                    setProSyncStatus('idle', { at: new Date().toISOString(), error: null });
                    logAppEvent({ type: 'pro_hub_sync_success', level: 'info', message: 'El hub de aula se sincronizó con Pasos Pro.' });
                } catch (error) {
                    if (cancelled) return;
                    const message = getApiErrorMessage(error, 'No se pudo sincronizar el hub de aula con Pasos Pro.');
                    setSyncError(message);
                    setProSyncStatus('error', { at: lastProSyncAt, error: message });
                    logAppEvent({ type: 'pro_hub_sync_failed', level: 'error', message });
                }
            })();
        }, 900);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [currentUser, hydratedProUserId, lastProSyncAt, localHub, replaceHubConfig, setProSyncStatus]);

    const showHydrationBanner = Boolean(currentUser?.mode === 'pro' && needsHydration);
    const showSyncError = Boolean(currentUser?.mode === 'pro' && !needsHydration && syncError);
    const activeBoard = boards.find(board => board.id === activeBoardId);

    return (
        <>
            {showHydrationBanner && (
                <div className="fixed top-4 left-1/2 z-modal -translate-x-1/2 rounded-full border border-mint/30 bg-lme-surface-alt px-4 py-2 text-sm text-ink shadow-2xl">
                    Restaurando sesion Pro y cargando tableros remotos...
                </div>
            )}
            {showSyncError && activeBoard && (
                <div className="fixed top-4 left-1/2 z-modal -translate-x-1/2 rounded-full border border-lme-danger/30 bg-lme-surface-alt px-4 py-2 text-sm text-lme-danger/80 shadow-2xl">
                    {syncError}
                </div>
            )}
        </>
    );
}
