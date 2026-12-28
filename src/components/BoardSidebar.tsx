import { useState } from 'react';
import { PanelRight, X } from 'lucide-react';
import { useStore, type Board, type Column } from '../store/boardStore';
import { SidebarIconStrip } from './SidebarIconStrip';
import { CLASSROOM_SIDEBAR_PANELS, ORG_SIDEBAR_PANELS, type SidebarPanelDef } from './sidebarPanels';
import { ClassroomQuickCreate } from './ClassroomQuickCreate';
import { BoardInsightsPanel } from './BoardInsightsPanel';
import { WorkspaceContextBar } from './WorkspaceContextBar';
import { TeamActivityPanel } from './TeamActivityPanel';
import { TeamCoordinationPanel } from './TeamCoordinationPanel';
import { TeamMeetingPanel } from './TeamMeetingPanel';
import type { ProBoardInsightsResponse } from '../services/pasosApi';
import type { SupportedBoardType } from '../utils/boardPresets';

interface Props {
    board: Board;
    isProUser: boolean;
    isClassroomWorkspace: boolean;
    isReadOnlyBoard: boolean;
    canCreateBoardInWorkspace: boolean;
    columns: Column[];
    activePanel: string | null;
    onChangePanel: (panel: string | null) => void;
    onQuickCreateTask: (columnId: string, title: string) => void;
    onRequestCreateBoard: (boardType?: SupportedBoardType | null) => void;
    onSelectLearner: (learnerKey: string | null) => void;
    remoteInsights: ProBoardInsightsResponse | null;
    remoteInsightsLoading: boolean;
    remoteInsightsError: string | null;
}

/**
 * Barra lateral del tablero. En pantallas anchas (≥ 1280 px) es la tira de
 * iconos con el panel expandido junto al Kanban; por debajo, un botón flotante
 * abre los mismos paneles en un cajón lateral, así el iPad y el móvil no
 * pierden la entrada rápida ni el panel docente.
 */
export function BoardSidebar({
    board,
    isProUser,
    isClassroomWorkspace,
    isReadOnlyBoard,
    canCreateBoardInWorkspace,
    columns,
    activePanel,
    onChangePanel,
    onQuickCreateTask,
    onRequestCreateBoard,
    onSelectLearner,
    remoteInsights,
    remoteInsightsLoading,
    remoteInsightsError,
}: Props) {
    const { proSyncState, lastProSyncAt, lastProSyncError } = useStore();
    const [drawerOpen, setDrawerOpen] = useState(false);

    const isTeamBoard = board.contextType === 'team' && isProUser && !isClassroomWorkspace;
    const sidebarPanels: SidebarPanelDef[] = isClassroomWorkspace
        ? CLASSROOM_SIDEBAR_PANELS.map((p) => ({ ...p, available: true }))
        : ORG_SIDEBAR_PANELS.map((p) => ({
            ...p,
            available: p.key === 'workspace_context' || isTeamBoard,
        }));
    const availablePanels = sidebarPanels.filter((p) => p.available);
    const activeDef = sidebarPanels.find((p) => p.key === activePanel);

    const openDrawer = () => {
        if (!activePanel && availablePanels[0]) onChangePanel(availablePanels[0].key);
        setDrawerOpen(true);
    };
    const closeDrawer = () => {
        setDrawerOpen(false);
        // Al cerrar el cajón no queda ningún panel activo: si la ventana crece
        // hasta escritorio, el Kanban vuelve a verse entero.
        onChangePanel(null);
    };

    const renderPanelContent = () => {
        if (!activePanel) return null;
        if (isClassroomWorkspace) {
            if (activePanel === 'quick_create') {
                return (
                    <ClassroomQuickCreate
                        columns={columns}
                        disabled={isReadOnlyBoard}
                        onCreate={onQuickCreateTask}
                    />
                );
            }
            return (
                <BoardInsightsPanel
                    board={board}
                    isProUser={isProUser}
                    proSyncState={proSyncState}
                    lastProSyncAt={lastProSyncAt}
                    lastProSyncError={lastProSyncError}
                    remoteInsights={remoteInsights}
                    remoteInsightsLoading={remoteInsightsLoading}
                    remoteInsightsError={remoteInsightsError}
                    onSelectLearner={onSelectLearner}
                />
            );
        }
        if (activePanel === 'workspace_context') {
            return (
                <WorkspaceContextBar
                    allowPersonalWorkspace={false}
                    onRequestCreateBoard={(boardType) => {
                        if (!canCreateBoardInWorkspace) return;
                        onRequestCreateBoard(boardType ?? null);
                    }}
                />
            );
        }
        if (activePanel === 'team_coordination') return <TeamCoordinationPanel board={board} />;
        if (activePanel === 'team_meeting') return <TeamMeetingPanel board={board} readOnly={isReadOnlyBoard} />;
        if (activePanel === 'team_activity') return <TeamActivityPanel board={board} readOnly={isReadOnlyBoard} />;
        return null;
    };

    if (availablePanels.length === 0) return null;

    return (
        <>
            {/* ── Escritorio: panel expandido + tira de iconos ── */}
            {activePanel && activeDef && (
                <aside className="pasos-sidebar hidden xl:flex flex-col flex-1 min-w-0 border-l border-lme-border/50 overflow-y-auto animate-in slide-in-from-right-4 duration-200" style={{ maxHeight: 'calc(100vh - 5rem)' }}>
                    <div className="flex items-center px-4 py-3 border-b border-lme-border/50 shrink-0">
                        <div>
                            <p className="text-xs font-bold text-ink">{activeDef.label}</p>
                            <p className="text-[11px] text-sub mt-0.5 leading-4">{activeDef.help}</p>
                        </div>
                    </div>
                    <div className="p-4 flex flex-col gap-4">
                        {renderPanelContent()}
                    </div>
                </aside>
            )}
            <SidebarIconStrip
                panels={sidebarPanels}
                activePanel={activePanel}
                onToggle={(key) => onChangePanel(activePanel === key ? null : key)}
                onShowKanban={() => onChangePanel(null)}
            />

            {/* ── Tableta y móvil: botón flotante + cajón ── */}
            {!drawerOpen && (
                <button
                    type="button"
                    onClick={openDrawer}
                    className="xl:hidden fixed bottom-6 right-6 z-dropdown-backdrop inline-flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-bold text-lme-background shadow-2xl hover:bg-fisico transition-colors"
                    aria-label="Abrir paneles del tablero"
                    title={isClassroomWorkspace ? 'Entrada rápida y panel docente' : 'Paneles de equipo'}
                >
                    <PanelRight className="w-4 h-4" />
                    Paneles
                </button>
            )}
            {drawerOpen && (
                <div className="xl:hidden fixed inset-0 z-modal" role="dialog" aria-modal="true" aria-label={activeDef?.label ?? 'Paneles del tablero'}>
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={closeDrawer} />
                    <aside className="pasos-sidebar absolute right-0 top-0 h-full w-[min(100vw,28rem)] bg-lme-surface-alt border-l border-lme-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
                        <div className="flex items-center gap-2 px-3 py-3 border-b border-lme-border/50 shrink-0">
                            <div role="tablist" className="flex flex-1 items-center gap-1 overflow-x-auto">
                                {availablePanels.map((panel) => {
                                    const isActive = activePanel === panel.key;
                                    return (
                                        <button
                                            key={panel.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={isActive}
                                            onClick={() => onChangePanel(panel.key)}
                                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${isActive ? 'bg-sky/20 text-sky' : 'text-sub hover:text-ink'}`}
                                        >
                                            {panel.icon}
                                            {panel.label}
                                        </button>
                                    );
                                })}
                            </div>
                            <button type="button" onClick={closeDrawer} aria-label="Cerrar paneles" className="p-2 text-sub hover:text-ink transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        {activeDef && (
                            <p className="px-4 pt-3 text-[11px] leading-4 text-sub">{activeDef.help}</p>
                        )}
                        <div className="p-4 flex flex-col gap-4 overflow-y-auto">
                            {renderPanelContent()}
                        </div>
                    </aside>
                </div>
            )}
        </>
    );
}
