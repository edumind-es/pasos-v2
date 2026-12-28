/*
 * Copyright (C) 2024-2026 Luis Vilela Acuña <contacto@edumind.es>
 * Author: Luis Vilela Acuña
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { useMemo, useEffect, useState, useRef } from 'react';
import { useBoardViewState } from '../hooks/useBoardViewState';
import { useShareBoard } from '../hooks/useShareBoard';
import { useBoardInsights } from '../hooks/useBoardInsights';
import { Plus, Play, Download, Share2, Sparkles, Layers3, FileDown, UserRoundPlus, FileText } from 'lucide-react';
import { useBoardStore, useStore, type BoardMeta } from '../store/boardStore';
import { BoardMetaChip } from '../components/BoardMetaChip';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import TaskModal from '../components/TaskModal';
import AIWizardModal from '../components/AIWizardModal';
import { dragCarriesFiles, pickSessionFile, readSessionFile, SessionFileError } from '../utils/sessionFile';
import { EditableBoardTitle } from '../components/EditableBoardTitle';
import { TextActionDialog } from '../components/TextActionDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DndContext, DragOverlay, useSensor, useSensors, PointerSensor, KeyboardSensor, type DragStartEvent, type DragOverEvent, defaultDropAnimationSideEffects, type DropAnimation } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { createPortal } from 'react-dom';
import { BoardColumn } from '../components/BoardColumn';
import { TaskCard } from '../components/TaskCard';
import { BoardToolbar } from '../components/BoardToolbar';
import { useConfetti } from '../hooks/useConfetti';
import { BoardTemplateDialog } from '../components/BoardTemplateDialog';
import { AppHeader } from '../components/AppHeader';
import { WorkspaceContextBar } from '../components/WorkspaceContextBar';
import { CreateBoardDialog } from '../components/CreateBoardDialog';
import { LearnerReviewDialog } from '../components/LearnerReviewDialog';
import { BoardAssignmentsDialog } from '../components/BoardAssignmentsDialog';
import { BoardDocumentsPanel } from '../components/BoardDocumentsPanel';
import { BoardShareModal } from '../components/BoardShareModal';
import { BoardTrashModal, UndoDeleteToast } from '../components/BoardTrashModal';
import { BoardSidebar } from '../components/BoardSidebar';
import { ProWorkspaceGate, ClassroomTemplatePicker, EmptyWorkspaceNotice } from '../components/BoardEmptyStates';
import { downloadBoardReportHtml } from '../utils/boardReports';
import type { SupportedBoardType } from '../utils/boardPresets';
import { getWorkspaceModeFromPath, getWorkspaceSubPath, matchesWorkspaceContext } from '../utils/workspaceRoutes';
import { useLogout } from '../hooks/useLogout';
import { logAppEvent } from '../services/appTelemetry';

function BoardView() {
    const boardStore = useBoardStore();
    const { addTask, deleteTask, moveTask, addColumn, deleteColumn, updateColumn } = boardStore;
    const {
        boards,
        activeBoardId,
        currentUser,
        currentOrganizationId,
        currentTeamId,
        updateBoardTitle,
        updateBoardMeta,
        deletedTasks,
        restoreDeletedTask,
        selectedTaskIds,
        toggleTaskSelection,
        clearTaskSelection,
        setSelectedTaskIds,
        createBoard,
        setActiveBoard,
    } = useStore();
    const navigate = useNavigate();
    const location = useLocation();
    const { triggerConfetti, ConfettiComponent } = useConfetti();
    const {
        editingTask, setEditingTask,
        activeDragTask, setActiveDragTask,
        targetColumnId, setTargetColumnId,
        showTrash, setShowTrash,
        showUndo, setShowUndo,
        activeSidePanel, setActiveSidePanel,
        selectionBoardId, setSelectionBoardId,
        undoTimeoutRef,
        searchQuery, setSearchQuery,
        filterColor, setFilterColor,
        columnDialog, setColumnDialog,
        columnToDelete, setColumnToDelete,
        createBoardDialogOpen, setCreateBoardDialogOpen,
        createBoardPreset, setCreateBoardPreset,
        showAIWizard, setShowAIWizard,
        showTemplateLibrary, setShowTemplateLibrary,
        showAssignmentsDialog, setShowAssignmentsDialog,
        showDocumentsPanel, setShowDocumentsPanel,
    } = useBoardViewState();

    // ── Soltar un archivo de sesión (.md) sobre el tablero ──
    const [sessionDrop, setSessionDrop] = useState<{ content: string; fileName: string } | null>(null);
    const [fileDragging, setFileDragging] = useState(false);
    const [fileDropError, setFileDropError] = useState<string | null>(null);
    // Contador de entradas/salidas: sin él, pasar sobre un hijo apaga la capa.
    const dragDepthRef = useRef(0);

    const handleFileDragOver = (event: React.DragEvent) => {
        if (!dragCarriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        setFileDragging(true);
    };

    const handleFileDragEnter = (event: React.DragEvent) => {
        if (!dragCarriesFiles(event.dataTransfer)) return;
        dragDepthRef.current += 1;
        setFileDragging(true);
    };

    const handleFileDragLeave = () => {
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setFileDragging(false);
    };

    const handleFileDrop = async (event: React.DragEvent) => {
        if (!dragCarriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        dragDepthRef.current = 0;
        setFileDragging(false);
        setFileDropError(null);
        const file = pickSessionFile(event.dataTransfer);
        if (!file) return;
        try {
            const { content, fileName } = await readSessionFile(file);
            setSessionDrop({ content, fileName });
            setShowAIWizard(true);
        } catch (e) {
            setFileDropError(e instanceof SessionFileError ? e.message : 'No se pudo leer el archivo.');
        }
    };

    const isProUser = currentUser?.mode === 'pro';
    const workspaceMode = getWorkspaceModeFromPath(location.pathname);
    const isClassroomWorkspace = workspaceMode === 'classroom';
    const isEmbedded = useMemo(() => {
        const params = new URLSearchParams(location.search);
        return params.get('embed') === '1' || params.get('board') === '1';
    }, [location.search]);
    const compactEmbed = isEmbedded && isClassroomWorkspace;
    const effectiveOrganizationId = isClassroomWorkspace ? null : currentOrganizationId;
    const effectiveTeamId = isClassroomWorkspace ? null : currentTeamId;
    const allowPersonalWorkspace = isClassroomWorkspace;
    const canCreateBoardInWorkspace = isClassroomWorkspace || !isProUser || Boolean(effectiveOrganizationId || effectiveTeamId);
    const visibleBoards = useMemo(() => (
        boards.filter((board) => matchesWorkspaceContext(
            board,
            isProUser,
            currentUser?.id ?? null,
            effectiveOrganizationId,
            effectiveTeamId,
            allowPersonalWorkspace,
        ))
    ), [allowPersonalWorkspace, boards, currentUser?.id, effectiveOrganizationId, effectiveTeamId, isProUser]);
    const currentBoard = visibleBoards.find(b => b.id === activeBoardId) ?? null;
    const shareUnsupported = Boolean(
        isProUser
        && (!isClassroomWorkspace || currentBoard?.contextType === 'team' || currentBoard?.contextType === 'organization')
    );
    const currentBoardId = currentBoard?.id ?? null;

    const {
        showShareModal, setShowShareModal,
        shareCode,
        copied: shareCopied,
        isSharing,
        shareError,
        shareExpiresAt,
        requiresPro: shareRequiresPro,
        handleShare,
        handleRegenerate,
        handleCopy: handleShareCopy,
    } = useShareBoard({ currentBoard, activeBoardId, isProUser });

    // `?crear=…` ya abrió el diálogo correspondiente al montar: se limpia la URL.
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (!params.has('crear')) return;
        params.delete('crear');
        const search = params.toString();
        navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
    }, [location.pathname, location.search, navigate]);

    const {
        remoteInsights, setRemoteInsights,
        remoteInsightsLoading,
        remoteInsightsError,
        setSelectedLearnerKey,
        selectedLearner,
    } = useBoardInsights({ isProUser, currentBoardId, isClassroomWorkspace, shareCode, shareExpiresAt });

    const columns = useMemo(() => currentBoard?.columns ?? [], [currentBoard]);
    const tasks = useMemo(() => currentBoard?.tasks ?? [], [currentBoard]);
    const isReadOnlyBoard = Boolean(isProUser && currentBoard?.remoteRole === 'viewer');
    const selectionMode = Boolean(activeBoardId && selectionBoardId === activeBoardId);
    const deletedForBoard = useMemo(() => {
        if (!activeBoardId) return [];
        return deletedTasks.filter(entry => entry.boardId === activeBoardId);
    }, [deletedTasks, activeBoardId]);
    const lastDeleted = deletedForBoard[deletedForBoard.length - 1];

    useEffect(() => {
        if (!compactEmbed || typeof window === 'undefined' || window.parent === window) {
            return;
        }

        window.parent.postMessage({
            type: 'board:ready',
            appId: 'pasos',
            status: 'ready',
            boardId: currentBoard?.id ?? null,
        }, '*');
        window.parent.postMessage({ type: 'board:state:request' }, '*');

        const postMetrics = () => {
            const viewportWidth = window.innerWidth;
            const preferredWidth = Math.max(1080, Math.min(1600, viewportWidth + 220));
            const preferredHeight = Math.max(680, Math.min(1400, document.documentElement.scrollHeight));
            window.parent.postMessage({
                type: 'board:embed:metrics',
                appId: 'pasos',
                width: preferredWidth,
                height: preferredHeight,
            }, '*');
        };

        const raf = window.requestAnimationFrame(postMetrics);
        const observer = new ResizeObserver(() => postMetrics());
        observer.observe(document.body);
        window.addEventListener('resize', postMetrics);

        return () => {
            window.cancelAnimationFrame(raf);
            observer.disconnect();
            window.removeEventListener('resize', postMetrics);
        };
    }, [compactEmbed, currentBoard?.id, columns.length, tasks.length]);

    useEffect(() => {
        const activeVisible = activeBoardId ? visibleBoards.some((board) => board.id === activeBoardId) : false;
        if (activeVisible) {
            return;
        }
        if (visibleBoards.length > 0) {
            setActiveBoard(visibleBoards[0].id);
            return;
        }
        if (activeBoardId) {
            setActiveBoard(null);
        }
    }, [activeBoardId, setActiveBoard, visibleBoards]);

    useEffect(() => {
        return () => {
            if (undoTimeoutRef.current) {
                window.clearTimeout(undoTimeoutRef.current);
            }
        };
    }, [undoTimeoutRef]);

    useEffect(() => {
        if (selectionBoardId && selectionBoardId !== activeBoardId) {
            clearTaskSelection();
        }
    }, [activeBoardId, clearTaskSelection, selectionBoardId]);

    useEffect(() => {
        const taskIds = new Set(tasks.map(task => task.id));
        const filtered = selectedTaskIds.filter(id => taskIds.has(id));
        if (filtered.length !== selectedTaskIds.length) {
            setSelectedTaskIds(filtered);
        }
    }, [tasks, selectedTaskIds, setSelectedTaskIds]);

    const handleLogout = useLogout();

    // Filter tasks based on search and color
    const filteredTasks = useMemo(() => {
        return tasks.filter(task => {
            const matchesSearch = !searchQuery ||
                task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                task.description?.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesColor = !filterColor || task.color === filterColor;
            return matchesSearch && matchesColor;
        });
    }, [tasks, searchQuery, filterColor]);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8, // Prevent accidental drags
            }
        }),
        // Vía de teclado: con el foco en la tarjeta, Espacio/Enter la levanta,
        // las flechas la llevan a otra columna y Espacio/Enter la suelta (Esc cancela).
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const handleAddTask = (columnId: string) => {
        if (isReadOnlyBoard) return;
        addTask(columnId, 'Nueva Tarea');
    };

    const handleQuickCreateTask = (columnId: string, title: string) => {
        if (isReadOnlyBoard || !currentBoard) return;
        addTask(columnId, title);
        logAppEvent({
            type: 'classroom_quick_task_created',
            level: 'info',
            message: 'Se creó una tarea rápida en Pasos Aula.',
            metadata: { board_id: currentBoard.id, column_id: columnId },
        });
    };

    const handleAddColumn = () => {
        if (isReadOnlyBoard) return;
        setColumnDialog({
            mode: 'create',
            value: '',
        });
    };

    const handleDeleteColumn = (id: string) => {
        if (isReadOnlyBoard) return;
        const column = columns.find(item => item.id === id);
        if (!column) return;
        setColumnToDelete({ id, title: column.title });
    };

    const handleEditColumn = (id: string, currentTitle: string) => {
        if (isReadOnlyBoard) return;
        setColumnDialog({
            mode: 'edit',
            value: currentTitle,
            columnId: id,
        });
    };

    // Export board to JSON
    const handleExport = () => {
        const data = JSON.stringify({ columns, tasks }, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pasos-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
    };

    const handlePedagogicalExport = () => {
        if (!currentBoard) return;
        downloadBoardReportHtml(currentBoard, remoteInsights);
        logAppEvent({
            type: 'pedagogical_report_exported',
            level: 'info',
            message: 'Se exportó un informe pedagógico del tablero activo.',
            metadata: { board_id: currentBoard.id },
        });
    };

    const handleTaskClick = (taskId: string) => {
        if (selectionMode) {
            toggleTaskSelection(taskId);
            return;
        }
        setEditingTask(taskId);
    };

    const handleToggleSelectionMode = () => {
        if (!activeBoardId) return;

        if (selectionMode) {
            clearTaskSelection();
            setSelectionBoardId(null);
            return;
        }

        setSelectionBoardId(activeBoardId);
    };

    const showUndoToast = () => {
        setShowUndo(true);
        if (undoTimeoutRef.current) {
            window.clearTimeout(undoTimeoutRef.current);
        }
        undoTimeoutRef.current = window.setTimeout(() => {
            setShowUndo(false);
            undoTimeoutRef.current = null;
        }, 6000);
    };

    const submitColumnDialog = () => {
        if (isReadOnlyBoard) return;
        if (!columnDialog) return;
        const nextTitle = columnDialog.value.trim();
        if (!nextTitle) return;

        if (columnDialog.mode === 'create') {
            addColumn(nextTitle);
            logAppEvent({
                type: 'column_created',
                level: 'info',
                message: 'Se creó una nueva columna en el tablero.',
                metadata: { title: nextTitle },
            });
        } else if (columnDialog.columnId) {
            updateColumn(columnDialog.columnId, nextTitle);
            logAppEvent({
                type: 'column_renamed',
                level: 'info',
                message: 'Se actualizó el nombre de una columna.',
                metadata: { title: nextTitle },
            });
        }

        setColumnDialog(null);
    };

    const submitCreateBoard = (payload: {
        title: string;
        contextType: 'personal' | 'organization' | 'team';
        boardType: SupportedBoardType;
        organizationId: string | null;
        teamId: string | null;
        meta?: BoardMeta;
    }) => {
        createBoard(payload.title, currentUser?.id, {
            contextType: payload.contextType,
            boardType: payload.boardType,
            organizationId: payload.organizationId,
            teamId: payload.teamId,
            meta: payload.meta,
        });
        setCreateBoardDialogOpen(false);
        setCreateBoardPreset(null);
        logAppEvent({
            type: 'board_created',
            level: 'info',
            message: 'Se creó un nuevo tablero.',
            metadata: { title: payload.title, board_type: payload.boardType, context_type: payload.contextType },
        });
    };

    // Drag and Drop handlers
    const onDragStart = (event: DragStartEvent) => {
        if (selectionMode || isReadOnlyBoard) return;
        if (event.active.data.current?.type === 'Task') {
            setActiveDragTask(event.active.data.current.task);
            setTargetColumnId(null);
        }
    };

    const onDragOver = (event: DragOverEvent) => {
        if (selectionMode || isReadOnlyBoard) return;
        const { active, over } = event;
        if (!over) {
            setTargetColumnId(null);
            return;
        }

        const activeId = active.id;
        const overId = over.id;

        if (activeId === overId) return;

        const isActiveTask = active.data.current?.type === 'Task';
        const isOverTask = over.data.current?.type === 'Task';
        const isOverColumn = over.data.current?.type === 'Column';

        if (!isActiveTask) return;

        let newColumnId: string | null = null;

        // Task over Task - get the column from the task being hovered
        if (isActiveTask && isOverTask) {
            const overTask = tasks.find(t => t.id === overId);
            if (overTask) {
                newColumnId = overTask.columnId;
            }
        }

        // Task over Column
        if (isActiveTask && isOverColumn) {
            newColumnId = overId as string;
        }

        // Store the target column for visual feedback (if needed) and for dragEnd
        if (newColumnId) {
            setTargetColumnId(newColumnId);
        }
    };

    const onDragEnd = () => {
        if (selectionMode || isReadOnlyBoard) return;
        // Only move the task when drag ends
        if (activeDragTask && targetColumnId && activeDragTask.columnId !== targetColumnId) {
            moveTask(activeDragTask.id, targetColumnId);
        }

        setActiveDragTask(null);
        setTargetColumnId(null);
    };

    // Instrucciones y avisos del arrastre para lectores de pantalla, en español
    // (por defecto dnd-kit los emite en inglés). Se nombra la tarea, no su id.
    const nombreTarea = (id: string | number) => tasks.find(t => t.id === id)?.title ?? 'tarea';
    const nombreDestino = (id: string | number | undefined) => {
        if (id === undefined) return null;
        const columna = columns.find(c => c.id === id);
        if (columna) return `la columna «${columna.title}»`;
        const tarea = tasks.find(t => t.id === id);
        return tarea ? `la columna «${columns.find(c => c.id === tarea.columnId)?.title ?? ''}»` : null;
    };
    const dndAccesibilidad = {
        screenReaderInstructions: {
            draggable: 'Para mover la tarea pulsa Espacio o Enter, usa las flechas para llevarla a otra columna y vuelve a pulsar Espacio o Enter para soltarla. Escape cancela.',
        },
        announcements: {
            onDragStart: ({ active }: { active: { id: string | number } }) => `Has levantado la tarea «${nombreTarea(active.id)}».`,
            onDragOver: ({ active, over }: { active: { id: string | number }; over: { id: string | number } | null }) => {
                const destino = nombreDestino(over?.id);
                return destino ? `La tarea «${nombreTarea(active.id)}» está sobre ${destino}.` : `La tarea «${nombreTarea(active.id)}» no está sobre ninguna columna.`;
            },
            onDragEnd: ({ active, over }: { active: { id: string | number }; over: { id: string | number } | null }) => {
                const destino = nombreDestino(over?.id);
                return destino ? `Has soltado la tarea «${nombreTarea(active.id)}» en ${destino}.` : `Has soltado la tarea «${nombreTarea(active.id)}».`;
            },
            onDragCancel: ({ active }: { active: { id: string | number } }) => `Movimiento de la tarea «${nombreTarea(active.id)}» cancelado.`,
        },
    };

    const dropAnimation: DropAnimation = {
        sideEffects: defaultDropAnimationSideEffects({
            styles: {
                active: {
                    opacity: '0.5',
                },
            },
        }),
    };

    if (!isClassroomWorkspace && !isProUser) {
        return <ProWorkspaceGate />;
    }

    return (
        <div
            className={`min-h-screen text-lme-text flex flex-col font-sans ${compactEmbed ? 'pasos-board-embed' : ''}`}
            onDragEnter={handleFileDragEnter}
            onDragOver={handleFileDragOver}
            onDragLeave={handleFileDragLeave}
            onDrop={handleFileDrop}
        >
            {fileDragging && (
                <div className="fixed inset-0 z-dropdown flex items-center justify-center bg-black/70 backdrop-blur-sm pointer-events-none">
                    <div className="rounded-2xl border-2 border-dashed border-vio bg-lme-surface-alt px-10 py-8 text-center shadow-2xl">
                        <p className="text-xl font-bold text-ink">Suelta aquí tu sesión</p>
                        <p className="text-sm text-sub mt-1">Archivo .md de la plantilla de sesión · se lee en tu dispositivo</p>
                    </div>
                </div>
            )}
            {fileDropError && (
                <div role="alert" className="fixed bottom-6 left-1/2 -translate-x-1/2 z-dropdown max-w-md rounded-xl border border-lme-danger/40 bg-lme-surface-alt px-4 py-3 text-sm text-lme-danger shadow-2xl">
                    {fileDropError}
                    <button onClick={() => setFileDropError(null)} className="ml-3 font-bold" aria-label="Cerrar aviso">×</button>
                </div>
            )}
            {!compactEmbed && (
                <AppHeader
                    workspaceMode={workspaceMode}
                    currentView="kanban"
                    onCreateBoard={() => {
                        if (!canCreateBoardInWorkspace) return;
                        setCreateBoardPreset(null);
                        setCreateBoardDialogOpen(true);
                    }}
                    actions={(
                        <>
                            {/* Función diferencial de Pasos: convertir la sesión en Markdown en un tablero. Siempre a la vista. */}
                            <button
                                type="button"
                                onClick={() => setShowAIWizard(true)}
                                disabled={!canCreateBoardInWorkspace}
                                aria-label="Crear desde Markdown"
                                title="Crear tablero desde Markdown (sesión generada con IA o lista de pasos)"
                                className="h-8 sm:h-9 flex items-center gap-1.5 px-1.5 sm:px-3 rounded-lg bg-vio/15 border border-vio/30 text-vio hover:bg-vio/25 transition-colors text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <Sparkles className="w-4 h-4" />
                                <span className="hidden sm:inline">Desde Markdown</span>
                            </button>
                            {isClassroomWorkspace && (
                                <Link
                                    to={getWorkspaceSubPath('classroom', 'present')}
                                    className="hidden sm:flex h-9 items-center gap-1.5 px-3 rounded-lg bg-ink text-lme-background hover:bg-fisico transition-colors text-sm font-bold uppercase tracking-wide"
                                    aria-label="Presentar"
                                    title="Presentar en la pizarra"
                                >
                                    <Play className="w-4 h-4 fill-current" />
                                    <span className="hidden xl:inline">Presentar</span>
                                </Link>
                            )}
                            {isClassroomWorkspace && isProUser && (
                                <button
                                    type="button"
                                    onClick={() => setShowAssignmentsDialog(true)}
                                    disabled={!currentBoard || isReadOnlyBoard}
                                    className="hidden xl:flex h-9 items-center gap-2 px-3 rounded-lg border border-mint/30 bg-mint/10 text-mint hover:bg-mint/20 transition-colors text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <UserRoundPlus className="w-4 h-4" />
                                    Asignar
                                </button>
                            )}
                            {isClassroomWorkspace && (
                                <button
                                    onClick={handleShare}
                                    disabled={isReadOnlyBoard || shareUnsupported}
                                    title={shareUnsupported ? 'Este espacio no admite enlaces anónimos de alumno' : 'Compartir con la clase'}
                                    aria-label="Compartir"
                                    className="h-8 sm:h-9 flex items-center gap-2 px-1.5 sm:px-3 rounded-lg border border-mint/30 bg-mint/10 text-mint hover:bg-mint/20 transition-colors text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <Share2 className="w-4 h-4" />
                                    <span className="hidden xl:inline">Compartir</span>
                                </button>
                            )}
                        </>
                    )}
                    overflowItems={[
                        { kind: 'heading' as const, label: 'Herramientas' },
                        { kind: 'action' as const, label: 'Documentos', icon: <FileText className="w-4 h-4 text-sub" />, onClick: () => setShowDocumentsPanel(true), disabled: !currentBoard },
                        { kind: 'action' as const, label: 'Plantillas', icon: <Layers3 className="w-4 h-4 text-sub" />, onClick: () => setShowTemplateLibrary(true) },
                        { kind: 'separator' as const },
                        { kind: 'heading' as const, label: 'Exportar' },
                        { kind: 'action' as const, label: 'Informe pedagógico', icon: <FileDown className="w-4 h-4 text-sub" />, onClick: handlePedagogicalExport, disabled: !currentBoard },
                        { kind: 'action' as const, label: 'Copia de seguridad (JSON)', icon: <Download className="w-4 h-4 text-sub" />, onClick: handleExport },
                    ]}
                />
            )}

            <main className={`flex-1 p-4 sm:p-6 xl:p-8 ${compactEmbed ? 'overflow-x-auto pasos-board-embed-main' : ''}`}>
                {isReadOnlyBoard && (
                    <div className="mb-4 rounded-2xl border border-lme-warning/30 bg-lme-warning/10 p-4 text-sm text-lme-warning/85">
                        Estás en modo solo lectura para este tablero de equipo. Puedes consultarlo, pero no editarlo desde este perfil.
                    </div>
                )}

                {!isClassroomWorkspace && !currentBoard && (
                    <WorkspaceContextBar
                        allowPersonalWorkspace={false}
                        onRequestCreateBoard={(boardType) => {
                            if (!canCreateBoardInWorkspace) return;
                            setCreateBoardPreset(boardType ?? null);
                            setCreateBoardDialogOpen(true);
                        }}
                    />
                )}

                {!currentBoard && isClassroomWorkspace && canCreateBoardInWorkspace && (
                    <ClassroomTemplatePicker
                        onPickTemplate={(type) => {
                            setCreateBoardPreset(type);
                            setCreateBoardDialogOpen(true);
                        }}
                        onPickMarkdown={() => setShowAIWizard(true)}
                    />
                )}

                {!currentBoard && (!isClassroomWorkspace || !canCreateBoardInWorkspace) && (
                    <EmptyWorkspaceNotice
                        isClassroomWorkspace={isClassroomWorkspace}
                        canCreateBoard={canCreateBoardInWorkspace}
                        onCreateBoard={() => {
                            if (!canCreateBoardInWorkspace) return;
                            setCreateBoardPreset(null);
                            setCreateBoardDialogOpen(true);
                        }}
                    />
                )}

                {currentBoard && (
                    <div className={`flex items-start ${compactEmbed ? 'gap-4 flex-col' : 'flex-row'}`}>

                        {/* ── Área principal: Kanban — se oculta (en xl) cuando hay un panel
                            lateral activo para dejarle todo el ancho; la tira de iconos
                            conserva el botón «Kanban» para volver ── */}
                        <div className={compactEmbed
                            ? ''
                            : `flex-1 min-w-0 overflow-x-auto transition-all duration-200${activeSidePanel ? ' xl:hidden' : ''}`
                        }>
                            <section className={`rounded-2xl border border-lme-border bg-lme-surface-alt/65 p-4 shadow-[0_18px_50px_rgba(0,0,0,0.18)] sm:p-5 xl:p-6 ${compactEmbed ? 'pasos-board-embed-shell' : ''}`}>
                                {!compactEmbed && (
                                    <div className="mb-3 border-b-2 border-ink pb-3">
                                        <p className="plate-mono font-semibold text-fisico">
                                            {isClassroomWorkspace ? 'Kanban de aula' : currentBoard.contextType === 'team' ? 'Kanban de equipo' : 'Kanban de organización'}
                                        </p>
                                        <h1 className="mt-1 text-xl font-black text-ink truncate">
                                            {isReadOnlyBoard ? currentBoard.title : (
                                                <EditableBoardTitle
                                                    key={currentBoard.id}
                                                    board={currentBoard}
                                                    onSave={(title) => updateBoardTitle(currentBoard.id, title)}
                                                    className="text-xl font-black text-ink truncate max-w-full"
                                                />
                                            )}
                                        </h1>
                                        {isClassroomWorkspace && (
                                            <div className="mt-2">
                                                <BoardMetaChip
                                                    key={`meta-${currentBoard.id}`}
                                                    board={currentBoard}
                                                    readOnly={isReadOnlyBoard}
                                                    onSave={(meta) => updateBoardMeta(currentBoard.id, meta)}
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className={compactEmbed ? '' : 'mt-4'}>
                                    <BoardToolbar
                                        onSearch={setSearchQuery}
                                        onFilterColor={setFilterColor}
                                        activeFilter={filterColor}
                                        taskCount={filteredTasks.length}
                                        trashCount={deletedForBoard.length}
                                        onOpenTrash={() => setShowTrash(true)}
                                        selectionMode={isClassroomWorkspace ? selectionMode : false}
                                        selectedCount={selectedTaskIds.length}
                                        onToggleSelectionMode={isClassroomWorkspace ? handleToggleSelectionMode : undefined}
                                        onOpenSequence={isClassroomWorkspace ? () => navigate(getWorkspaceSubPath('classroom', 'secuencia')) : undefined}
                                        onClearSelection={isClassroomWorkspace ? clearTaskSelection : undefined}
                                    />
                                </div>

                                <div className={`${compactEmbed ? 'mt-3' : 'mt-4'} overflow-x-auto pb-2`}>
                                    <DndContext
                                        sensors={sensors}
                                        accessibility={dndAccesibilidad}
                                        onDragStart={onDragStart}
                                        onDragOver={onDragOver}
                                        onDragEnd={onDragEnd}
                                    >
                                        <div className="h-full min-w-full flex items-start gap-4 sm:min-w-max sm:gap-6">
                                            {columns.map(col => {
                                                const colTasks = filteredTasks.filter(t => t.columnId === col.id);
                                                const isCompletedColumn = col.title.toLowerCase().includes('terminado') || col.title.toLowerCase().includes('hecho');
                                                return (
                                                    <BoardColumn
                                                        key={col.id}
                                                        column={col}
                                                        tasks={colTasks}
                                                        onAddTask={handleAddTask}
                                                        onDeleteColumn={handleDeleteColumn}
                                                        onEditColumn={handleEditColumn}
                                                        onDeleteTask={(taskId) => {
                                                            if (isCompletedColumn) triggerConfetti();
                                                            deleteTask(taskId);
                                                            showUndoToast();
                                                        }}
                                                        onTaskClick={handleTaskClick}
                                                        selectionMode={selectionMode}
                                                        selectedTaskIds={selectedTaskIds}
                                                        onToggleTaskSelect={toggleTaskSelection}
                                                        readOnly={isReadOnlyBoard}
                                                    />
                                                );
                                            })}

                                            {!isReadOnlyBoard && (
                                                <button onClick={handleAddColumn} className="w-[min(20rem,calc(100vw-3rem))] sm:w-80 h-16 rounded-xl border border-dashed border-line text-sub hover:text-ink hover:border-lme-primary hover:bg-lme-primary/5 transition-all flex items-center justify-center gap-2 font-medium">
                                                    <Plus className="w-5 h-5" />
                                                    Nueva Columna
                                                </button>
                                            )}
                                        </div>

                                        {createPortal(
                                            <DragOverlay dropAnimation={dropAnimation}>
                                                {activeDragTask && (
                                                    <TaskCard
                                                        task={activeDragTask}
                                                        onClick={() => { }}
                                                        onDelete={() => { }}
                                                    />
                                                )}
                                            </DragOverlay>,
                                            document.body
                                        )}
                                    </DndContext>
                                </div>
                            </section>
                        </div>

                        {/* ── Sidebar: panel expandido + tira de iconos ── */}
                        {!compactEmbed && (
                            <BoardSidebar
                                board={currentBoard}
                                isProUser={isProUser}
                                isClassroomWorkspace={isClassroomWorkspace}
                                isReadOnlyBoard={isReadOnlyBoard}
                                canCreateBoardInWorkspace={canCreateBoardInWorkspace}
                                columns={columns}
                                activePanel={activeSidePanel}
                                onChangePanel={setActiveSidePanel}
                                onQuickCreateTask={handleQuickCreateTask}
                                onRequestCreateBoard={(boardType) => {
                                    setCreateBoardPreset(boardType ?? null);
                                    setCreateBoardDialogOpen(true);
                                }}
                                onSelectLearner={setSelectedLearnerKey}
                                remoteInsights={remoteInsights}
                                remoteInsightsLoading={remoteInsightsLoading}
                                remoteInsightsError={remoteInsightsError}
                            />
                        )}
                    </div>
                )}
            </main>

            {editingTask && (
                <TaskModal taskId={editingTask} onClose={() => setEditingTask(null)} readOnly={isReadOnlyBoard} />
            )}

            {/* Confetti animation */}
            {ConfettiComponent}

            {/* Aviso de deshacer borrado */}
            {showUndo && lastDeleted && (
                <UndoDeleteToast
                    lastDeleted={lastDeleted}
                    onUndo={() => {
                        restoreDeletedTask(lastDeleted.task.id);
                        setShowUndo(false);
                        if (undoTimeoutRef.current) {
                            window.clearTimeout(undoTimeoutRef.current);
                            undoTimeoutRef.current = null;
                        }
                    }}
                />
            )}

            {/* Papelera del tablero */}
            {showTrash && (
                <BoardTrashModal
                    entries={deletedForBoard}
                    onRestore={restoreDeletedTask}
                    onClose={() => setShowTrash(false)}
                />
            )}

            {/* Modal de compartir */}
            {showShareModal && (
                <BoardShareModal
                    isSharing={isSharing}
                    shareCode={shareCode}
                    shareError={shareError}
                    shareExpiresAt={shareExpiresAt}
                    copied={shareCopied}
                    requiresPro={shareRequiresPro}
                    accessCount={remoteInsights?.share_access_count ?? null}
                    learnerCount={remoteInsights?.learner_count ?? null}
                    onCopy={(target) => void handleShareCopy(target)}
                    onRegenerate={(ttl) => void handleRegenerate(ttl)}
                    onClose={() => setShowShareModal(false)}
                    onGoPro={() => void handleLogout()}
                />
            )}
            {/* AI Wizard Modal */}
            {showAIWizard && (
                <AIWizardModal
                    onClose={() => { setShowAIWizard(false); setSessionDrop(null); }}
                    initialInput={sessionDrop?.content}
                    initialFileName={sessionDrop?.fileName}
                    workspaceContext={isClassroomWorkspace ? {
                        // En Aula lo importado es del docente: no hereda el equipo
                        // ni la organización del tablero que estuviera abierto.
                        organizationId: null,
                        teamId: null,
                        contextType: 'personal',
                        boardType: 'learning_sequence',
                    } : {
                        organizationId: currentBoard?.organizationId ?? effectiveOrganizationId,
                        teamId: currentBoard?.teamId ?? effectiveTeamId,
                        contextType: currentBoard?.contextType ?? (effectiveTeamId ? 'team' : effectiveOrganizationId ? 'organization' : 'personal'),
                        boardType: currentBoard?.boardType ?? (effectiveTeamId ? 'team_coordination' : effectiveOrganizationId ? 'organization_project' : 'learning_sequence'),
                    }}
                />
            )}

            {showTemplateLibrary && (
                <BoardTemplateDialog
                    currentBoard={currentBoard ?? null}
                    onClose={() => setShowTemplateLibrary(false)}
                />
            )}


            {showDocumentsPanel && (
                <BoardDocumentsPanel
                    board={currentBoard}
                    isProUser={isProUser}
                    readOnly={isReadOnlyBoard}
                    onClose={() => setShowDocumentsPanel(false)}
                />
            )}

            {currentBoard && showAssignmentsDialog && (
                <BoardAssignmentsDialog
                    boardId={currentBoard.id}
                    boardTitle={currentBoard.title}
                    learners={remoteInsights?.learners}
                    onClose={() => setShowAssignmentsDialog(false)}
                />
            )}

            {currentBoard && selectedLearner && (
                <LearnerReviewDialog
                    board={currentBoard}
                    learner={selectedLearner}
                    onClose={() => setSelectedLearnerKey(null)}
                    onSaved={(updatedLearner) => {
                        setRemoteInsights((current) => {
                            if (!current) return current;
                            return {
                                ...current,
                                learners: current.learners.map((learner) => (
                                    learner.learner_key === updatedLearner.learner_key ? updatedLearner : learner
                                )),
                            };
                        });
                    }}
                />
            )}

            {columnDialog && (
                <TextActionDialog
                    title={columnDialog.mode === 'create' ? 'Nueva columna' : 'Renombrar columna'}
                    description={columnDialog.mode === 'create'
                        ? 'Escribe un nombre claro para la nueva columna del tablero.'
                        : 'Actualiza el nombre de la columna para reflejar mejor su función.'}
                    value={columnDialog.value}
                    confirmLabel={columnDialog.mode === 'create' ? 'Crear columna' : 'Guardar nombre'}
                    onValueChange={(value) => setColumnDialog({ ...columnDialog, value })}
                    onClose={() => setColumnDialog(null)}
                    onConfirm={submitColumnDialog}
                />
            )}

            {createBoardDialogOpen && (
                <CreateBoardDialog
                    isProUser={isProUser}
                    currentOrganizationId={effectiveOrganizationId}
                    currentTeamId={effectiveTeamId}
                    initialBoardType={createBoardPreset}
                    onClose={() => {
                        setCreateBoardDialogOpen(false);
                        setCreateBoardPreset(null);
                    }}
                    onConfirm={submitCreateBoard}
                    onOpenMarkdown={() => {
                        setCreateBoardDialogOpen(false);
                        setCreateBoardPreset(null);
                        setShowAIWizard(true);
                    }}
                />
            )}

            {columnToDelete && (
                <ConfirmDialog
                    title="Eliminar columna"
                    description={`Se eliminará la columna "${columnToDelete.title}" y sus tareas asociadas. Esta acción puede deshacerse desde la papelera del tablero.`}
                    confirmLabel="Eliminar columna"
                    onClose={() => setColumnToDelete(null)}
                    onConfirm={() => {
                        deleteColumn(columnToDelete.id);
                        logAppEvent({
                            type: 'column_deleted',
                            level: 'warning',
                            message: 'Se eliminó una columna del tablero.',
                            metadata: { title: columnToDelete.title },
                        });
                        setColumnToDelete(null);
                    }}
                />
            )}
        </div>
    );
}

export default BoardView;
