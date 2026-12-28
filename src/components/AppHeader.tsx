import { Suspense, lazy, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
    AlertCircle, Building2, CalendarClock, CalendarDays, CalendarRange, Columns2, Database, GraduationCap,
    Home, Layers3, LayoutGrid, ListOrdered, LogOut, Network, Palette, Play, User,
} from 'lucide-react';
import { useStore, type Board } from '../store/boardStore';
import { AccessibilityControls } from './AccessibilityControls';
import { BoardSwitcherButton } from './BoardSwitcherButton';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { CreateBoardDialog } from './CreateBoardDialog';
import { HeaderOverflowMenu, type OverflowItem } from './HeaderOverflowMenu';

// El centro de datos es grande y se abre pocas veces: se carga al pedirlo.
const StorageControlCenter = lazy(() => import('./StorageControlCenter').then((m) => ({ default: m.StorageControlCenter })));
import { useLogout } from '../hooks/useLogout';
import { deleteRemoteBoard, getApiErrorMessage } from '../services/pasosApi';
import { logAppEvent } from '../services/appTelemetry';
import { getWorkspaceSubPath, matchesWorkspaceContext, type WorkspaceMode } from '../utils/workspaceRoutes';

export type AppViewKey = 'kanban' | 'hub' | 'horario' | 'hoy' | 'present' | 'secuencia' | 'agenda' | 'timeline' | 'centro';

interface ViewDef {
    key: AppViewKey;
    label: string;
    icon: ReactNode;
    /** Sufijo de ruta dentro del espacio; vacío = raíz (kanban). */
    suffix: string;
}

const CLASSROOM_VIEWS: ViewDef[] = [
    { key: 'kanban', label: 'Kanban', icon: <Columns2 className="w-4 h-4" />, suffix: '' },
    { key: 'hub', label: 'Hub de aula', icon: <LayoutGrid className="w-4 h-4" />, suffix: 'hub' },
    { key: 'horario', label: 'Horario', icon: <CalendarClock className="w-4 h-4" />, suffix: 'hub?vista=horario' },
    { key: 'hoy', label: 'Hoy', icon: <CalendarDays className="w-4 h-4" />, suffix: 'hoy' },
    { key: 'present', label: 'Presentar', icon: <Play className="w-4 h-4" />, suffix: 'present' },
    { key: 'secuencia', label: 'Secuencia', icon: <ListOrdered className="w-4 h-4" />, suffix: 'secuencia' },
    { key: 'agenda', label: 'Agenda', icon: <CalendarRange className="w-4 h-4" />, suffix: 'agenda' },
    { key: 'timeline', label: 'Cronograma', icon: <Network className="w-4 h-4" />, suffix: 'timeline' },
];

const ORGANIZATION_VIEWS: ViewDef[] = [
    { key: 'kanban', label: 'Kanban', icon: <Columns2 className="w-4 h-4" />, suffix: '' },
    { key: 'agenda', label: 'Agenda', icon: <CalendarRange className="w-4 h-4" />, suffix: 'agenda' },
    { key: 'timeline', label: 'Cronograma', icon: <Network className="w-4 h-4" />, suffix: 'timeline' },
    { key: 'centro', label: 'Centro', icon: <Building2 className="w-4 h-4" />, suffix: 'centro' },
];

interface AppHeaderProps {
    /** Espacio activo. `null` en la pantalla de inicio: sin pestaña ni selector de tablero. */
    workspaceMode: WorkspaceMode | null;
    /** Vista actual, para resaltarla en el menú «Vistas». */
    currentView?: AppViewKey;
    /** Acciones primarias de la vista (p. ej. Markdown · Presentar · Compartir en el Kanban). */
    actions?: ReactNode;
    /** Entradas del menú «Más opciones» propias de la vista. */
    overflowItems?: OverflowItem[];
    /** Si la vista tiene su propio diálogo de creación (con plantillas), lo abre aquí. */
    onCreateBoard?: () => void;
}

/**
 * Barra de navegación única de Pasos. Misma estructura en todas las vistas:
 * logo · Aula/Claustro · tablero activo · [acciones de la vista] · Vistas · accesibilidad · cuenta.
 * También concentra el borrado de tableros, la creación básica y el centro de datos,
 * para que ninguna vista tenga que reimplementarlos.
 */
export function AppHeader({ workspaceMode, currentView, actions, overflowItems, onCreateBoard }: AppHeaderProps) {
    const {
        boards,
        currentUser,
        currentOrganizationId,
        currentTeamId,
        visualMode,
        setVisualMode,
        lastProSyncError,
        createBoard,
        deleteBoards,
    } = useStore();
    const handleLogout = useLogout();

    const isProUser = currentUser?.mode === 'pro';
    const isClassroom = workspaceMode === 'classroom';
    const effectiveOrganizationId = isClassroom ? null : currentOrganizationId;
    const effectiveTeamId = isClassroom ? null : currentTeamId;
    const canCreateBoard = isClassroom || !isProUser || Boolean(effectiveOrganizationId || effectiveTeamId);

    const visibleBoards = useMemo(() => {
        if (!workspaceMode) return [];
        return boards.filter((board) => matchesWorkspaceContext(
            board,
            isProUser,
            currentUser?.id ?? null,
            effectiveOrganizationId,
            effectiveTeamId,
            isClassroom,
        ));
    }, [boards, currentUser?.id, effectiveOrganizationId, effectiveTeamId, isClassroom, isProUser, workspaceMode]);

    const views = workspaceMode === 'organization' ? ORGANIZATION_VIEWS : CLASSROOM_VIEWS;
    const currentViewDef = views.find(v => v.key === currentView);
    const viewItems: OverflowItem[] = views.map(v => ({
        kind: 'link' as const,
        label: v.label,
        icon: v.icon,
        href: getWorkspaceSubPath(workspaceMode ?? 'classroom', v.suffix),
        active: v.key === currentView,
    }));

    // ── Menú de usuario ──
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [userMenuPos, setUserMenuPos] = useState<{ top: number; right: number }>({ top: 68, right: 8 });
    const avatarRef = useRef<HTMLButtonElement>(null);
    const [showStorageCenter, setShowStorageCenter] = useState(false);

    const openUserMenu = () => {
        if (!showUserMenu && avatarRef.current) {
            const rect = avatarRef.current.getBoundingClientRect();
            setUserMenuPos({ top: rect.bottom + 6, right: window.innerWidth - rect.right });
        }
        setShowUserMenu(v => !v);
    };

    // ── Crear tablero (básico) cuando la vista no aporta su propio diálogo ──
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const requestCreateBoard = () => {
        if (!canCreateBoard) return;
        if (onCreateBoard) onCreateBoard();
        else setCreateDialogOpen(true);
    };

    // ── Eliminar tableros (uno o varios) con una sola palabra de confirmación ──
    const [boardsToDelete, setBoardsToDelete] = useState<Board[]>([]);
    const [deletingBoards, setDeletingBoards] = useState(false);
    const [deleteBoardsError, setDeleteBoardsError] = useState<string | null>(null);

    /** Solo el propietario borra; un tablero de equipo en solo lectura no se puede. */
    const canDeleteBoard = (board: Board) => (
        (board.remoteRole ?? 'owner') === 'owner'
        && (!currentUser || board.ownerId === currentUser.id)
    );

    const confirmDeleteBoards = async () => {
        if (boardsToDelete.length === 0) return;
        setDeletingBoards(true);
        setDeleteBoardsError(null);
        const failed: string[] = [];
        const removable: string[] = [];
        for (const board of boardsToDelete) {
            if (isProUser) {
                try {
                    // En Pro el servidor manda: si no se borra allí, volvería al entrar.
                    await deleteRemoteBoard(board.id);
                } catch (error) {
                    failed.push(`${board.title}: ${getApiErrorMessage(error, 'no se pudo borrar en el servidor')}`);
                    continue;
                }
            }
            removable.push(board.id);
        }
        if (removable.length > 0) {
            deleteBoards(removable);
            logAppEvent({
                type: 'boards_deleted',
                level: 'info',
                message: `Se eliminaron ${removable.length} tablero(s).`,
                metadata: { count: removable.length, mode: isProUser ? 'pro' : 'local' },
            });
        }
        setDeletingBoards(false);
        if (failed.length > 0) {
            setDeleteBoardsError(failed.join(' · '));
            setBoardsToDelete(boardsToDelete.filter(b => !removable.includes(b.id)));
            return;
        }
        setBoardsToDelete([]);
    };

    return (
        <>
            <header className="sticky top-0 z-sticky glass-panel border-b border-lme-border/50 px-3 py-3 sm:px-6">
                <div className="mx-auto max-w-[1500px] flex items-center justify-between gap-1 sm:gap-2 min-w-0">
                    {/* IZQUIERDA: logo · espacio · tablero */}
                    <div className="flex items-center gap-1 sm:gap-3 min-w-0 flex-1">
                        <Link to="/" title="Inicio" className="shrink-0 hover:opacity-80 transition-opacity">
                            <img src="/icons/icon-192.png" alt="Pasos" className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl shadow-sm" />
                        </Link>

                        <div className="flex items-center bg-black/20 border border-line rounded-lg p-0.5 shrink-0">
                            <Link
                                to="/aula/hub?vista=horario"
                                aria-label="Aula"
                                aria-current={isClassroom ? 'page' : undefined}
                                className={`flex items-center gap-1 px-2 py-1 sm:px-3 sm:py-1.5 text-xs font-bold rounded-lg transition-colors ${isClassroom ? 'bg-sky/20 text-sky' : 'text-sub hover:text-ink'}`}
                            >
                                <GraduationCap className="w-3.5 h-3.5" />
                                <span className="hidden min-[380px]:inline">Aula</span>
                            </Link>
                            {isProUser && (
                                <Link
                                    to="/organizacion"
                                    aria-label="Claustro"
                                    aria-current={workspaceMode === 'organization' ? 'page' : undefined}
                                    className={`flex items-center gap-1 px-2 py-1 sm:px-3 sm:py-1.5 text-xs font-bold rounded-lg transition-colors ${workspaceMode === 'organization' ? 'bg-mint/20 text-mint' : 'text-sub hover:text-ink'}`}
                                >
                                    <Building2 className="w-3.5 h-3.5" />
                                    <span className="hidden min-[380px]:inline">Claustro</span>
                                </Link>
                            )}
                        </div>

                        {workspaceMode && (
                            <BoardSwitcherButton
                                visibleBoards={visibleBoards}
                                disabled={!canCreateBoard && visibleBoards.length === 0}
                                onCreateBoard={requestCreateBoard}
                                canDeleteBoard={canDeleteBoard}
                                onDeleteBoards={(selected) => { setDeleteBoardsError(null); setBoardsToDelete(selected); }}
                            />
                        )}
                    </div>

                    {/* DERECHA: acciones de la vista · Vistas · más · accesibilidad · cuenta */}
                    <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        {actions}

                        {workspaceMode && (
                            <HeaderOverflowMenu
                                items={viewItems}
                                label={currentViewDef?.label ?? 'Vistas'}
                                icon={currentViewDef?.icon ?? <Layers3 className="w-4 h-4" />}
                                title="Cambiar de vista"
                                accent
                            />
                        )}

                        {overflowItems && overflowItems.length > 0 && (
                            <HeaderOverflowMenu items={overflowItems} />
                        )}

                        <AccessibilityControls />

                        {isProUser && lastProSyncError && (
                            <button
                                type="button"
                                title={lastProSyncError}
                                onClick={openUserMenu}
                                className="h-8 sm:h-9 flex items-center gap-1.5 px-1.5 sm:px-3 rounded-lg border border-lme-danger/40 bg-lme-danger/10 text-lme-danger/80 text-xs font-semibold hover:bg-lme-danger/20 transition-colors"
                            >
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span className="hidden sm:inline">Sin sync</span>
                            </button>
                        )}

                        <button
                            ref={avatarRef}
                            type="button"
                            onClick={openUserMenu}
                            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-lme-primary/20 flex items-center justify-center border border-lme-primary/30 hover:bg-lme-primary/30 transition-colors"
                            title="Cuenta de usuario"
                            aria-haspopup="menu"
                            aria-expanded={showUserMenu}
                        >
                            <User className="w-4 h-4 text-lme-primary" />
                        </button>
                    </div>
                </div>
            </header>

            {showUserMenu && createPortal(
                <>
                    <div className="fixed inset-0" style={{ zIndex: 490 }} onClick={() => setShowUserMenu(false)} />
                    <div
                        className="fixed w-64 bg-lme-surface-alt border border-lme-border rounded-xl shadow-2xl p-2 animate-in fade-in zoom-in-95 duration-150"
                        style={{ top: userMenuPos.top, right: userMenuPos.right, zIndex: 500 }}
                        role="menu"
                    >
                        <div className="px-3 py-2 border-b border-line/50">
                            <p className="text-sm font-bold text-ink">{currentUser?.username ?? 'Usuario'}</p>
                            <p className="text-xs text-sub">
                                {currentUser?.role === 'teacher' ? 'Docente' : 'Alumno'} · {isProUser ? 'Cuenta Pro' : 'Uso local'}
                            </p>
                            {currentUser?.workspaceCode && (
                                <p className="mt-1 text-[11px] font-mono tracking-[0.16em] text-mint">{currentUser.workspaceCode}</p>
                            )}
                        </div>
                        {isProUser && lastProSyncError && (
                            <div className="mx-1 mt-2 rounded-lg border border-lme-danger/30 bg-lme-danger/10 px-3 py-2 text-xs leading-5 text-lme-danger/90">
                                {lastProSyncError}
                            </div>
                        )}
                        <Link
                            to="/"
                            onClick={() => setShowUserMenu(false)}
                            className="w-full text-left px-3 py-2 text-sm text-ink hover:bg-white/5 rounded-lg flex items-center gap-2 font-medium mt-1"
                        >
                            <Home className="w-4 h-4" />
                            Inicio
                        </Link>
                        <button
                            type="button"
                            onClick={() => { setShowStorageCenter(true); setShowUserMenu(false); }}
                            className="w-full text-left px-3 py-2 text-sm text-ink hover:bg-white/5 rounded-lg flex items-center gap-2 font-medium"
                        >
                            <Database className="w-4 h-4" />
                            Centro de datos
                        </button>
                        <button
                            type="button"
                            onClick={() => setVisualMode(visualMode === 'eink' ? 'edumind' : 'eink')}
                            className="w-full text-left px-3 py-2 text-sm text-ink hover:bg-white/5 rounded-lg flex items-center gap-2 font-medium"
                        >
                            <Palette className="w-4 h-4" />
                            {visualMode === 'eink' ? 'Modo color EDUmind' : 'Modo tinta electrónica'}
                        </button>
                        <button
                            type="button"
                            onClick={() => { setShowUserMenu(false); void handleLogout(); }}
                            className="w-full text-left px-3 py-2 text-sm text-lme-danger hover:bg-white/5 rounded-lg flex items-center gap-2 font-medium mt-1 border-t border-line/50 pt-3"
                        >
                            <LogOut className="w-4 h-4" />
                            Cerrar sesión
                        </button>
                    </div>
                </>,
                document.body
            )}

            {showStorageCenter && (
                <Suspense fallback={null}>
                    <StorageControlCenter onClose={() => setShowStorageCenter(false)} />
                </Suspense>
            )}

            {createDialogOpen && (
                <CreateBoardDialog
                    isProUser={isProUser}
                    currentOrganizationId={effectiveOrganizationId}
                    currentTeamId={effectiveTeamId}
                    initialBoardType={null}
                    onClose={() => setCreateDialogOpen(false)}
                    onConfirm={(payload) => {
                        createBoard(payload.title, currentUser?.id, {
                            contextType: payload.contextType,
                            boardType: payload.boardType,
                            organizationId: payload.organizationId,
                            teamId: payload.teamId,
                            // La ficha (asignatura, grupo, fecha) también desde aquí: el hub la usa.
                            meta: payload.meta,
                        });
                        setCreateDialogOpen(false);
                        logAppEvent({
                            type: 'board_created',
                            level: 'info',
                            message: 'Se creó un nuevo tablero.',
                            metadata: { title: payload.title, board_type: payload.boardType, context_type: payload.contextType },
                        });
                    }}
                />
            )}

            {boardsToDelete.length > 0 && (
                <ConfirmDeleteDialog
                    kind="tablero"
                    names={boardsToDelete.map(b => b.title)}
                    warning={deleteBoardsError
                        ?? (isProUser
                            ? 'Se borran el tablero, sus tareas y los enlaces compartidos con el alumnado, también en el servidor. No se puede deshacer.'
                            : 'Se borran el tablero y todas sus tareas de este navegador. No se puede deshacer; si quieres conservarlo, exporta antes una copia.')}
                    busy={deletingBoards}
                    onCancel={() => { setBoardsToDelete([]); setDeleteBoardsError(null); }}
                    onConfirm={() => void confirmDeleteBoards()}
                />
            )}
        </>
    );
}
