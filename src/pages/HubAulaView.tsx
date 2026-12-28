/*
 * Hub de aula: las áreas del docente como tarjetas con color, cada una con
 * sus tableros ordenados por fecha prevista, y un horario semanal que abre
 * el tablero que toca en cada franja.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { CalendarRange, LayoutGrid, Plus } from 'lucide-react';
import { AppHeader } from '../components/AppHeader';
import { useStore, type Board, type HubArea } from '../store/boardStore';
import { deleteRemoteBoard, getApiErrorMessage } from '../services/pasosApi';
import { getWorkspaceRootPath, matchesWorkspaceContext } from '../utils/workspaceRoutes';
import { emptyHubConfig, groupBoardsByArea, missingAreaNames, normalizeHubConfig, todayIso } from '../utils/hubAula';
import { LOCAL_HUB_OWNER } from '../store/slices/hubSlice';
import { HubAreaCard } from '../components/hub/HubAreaCard';
import { HubTimetable } from '../components/hub/HubTimetable';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { InlineCreateDialog } from '../components/InlineCreateDialog';
import AIWizardModal from '../components/AIWizardModal';
import { SessionFileError, readSessionFile } from '../utils/sessionFile';

type Tab = 'areas' | 'horario';

export default function HubAulaView() {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const tab: Tab = params.get('vista') === 'horario' ? 'horario' : 'areas';
    const {
        boards, currentUser, hubByUser,
        setActiveBoard, updateBoardMeta, createBoard, deleteBoard,
        addHubArea, ensureHubAreas, renameHubArea, setHubAreaColor, removeHubArea, moveHubArea,
        forgetHubBoard, setHubSlot, addHubPeriod, updateHubPeriod, removeHubPeriod,
    } = useStore();
    const [newArea, setNewArea] = useState('');
    const [areaError, setAreaError] = useState<string | null>(null);
    const [pendingDelete, setPendingDelete] = useState<Board | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [pendingAreaRemoval, setPendingAreaRemoval] = useState<HubArea | null>(null);
    const [creatingIn, setCreatingIn] = useState<HubArea | null>(null);
    // Archivo .md soltado sobre un área: se abre el asistente ya cargado y el tablero nace en esa área.
    const [sessionDrop, setSessionDrop] = useState<{ area: HubArea; content: string; fileName: string } | null>(null);
    const [dropError, setDropError] = useState<string | null>(null);
    const today = todayIso();
    const isProUser = currentUser?.mode === 'pro';

    const classroomBoards = useMemo(
        () => boards.filter(board => matchesWorkspaceContext(board, isProUser, currentUser?.id ?? null, null, null, true)),
        [boards, currentUser?.id, isProUser],
    );
    const config = useMemo(
        () => normalizeHubConfig(hubByUser[currentUser?.id ?? LOCAL_HUB_OWNER] ?? emptyHubConfig()),
        [hubByUser, currentUser?.id],
    );

    // Las asignaturas que ya traen los tableros se convierten en áreas sin pedir nada.
    useEffect(() => {
        const missing = missingAreaNames(config.areas, classroomBoards);
        if (missing.length > 0) ensureHubAreas(missing);
    }, [config.areas, classroomBoards, ensureHubAreas]);

    const groups = useMemo(() => groupBoardsByArea(config.areas, classroomBoards), [config.areas, classroomBoards]);
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

    const openBoard = (board: Board) => {
        setActiveBoard(board.id);
        navigate(getWorkspaceRootPath('classroom'));
    };

    const setSubject = (board: Board, subject: string | undefined) => {
        if ((board.meta?.subject ?? undefined) === subject) return;
        updateBoardMeta(board.id, { ...board.meta, subject });
    };

    const changeDate = (board: Board, value: string) => {
        updateBoardMeta(board.id, { ...board.meta, scheduledFor: value || undefined });
    };

    const onDragEnd = (event: DragEndEvent) => {
        const board = event.active.data.current?.board as Board | undefined;
        const over = event.over?.data.current as { areaId: string | null } | undefined;
        if (!board || !over) return;
        const area = over.areaId ? config.areas.find(a => a.id === over.areaId) : undefined;
        setSubject(board, area?.name);
    };

    const submitArea = (event: React.FormEvent) => {
        event.preventDefault();
        const name = newArea.trim();
        if (!name) return;
        const existed = config.areas.some(a => a.name.localeCompare(name, 'es', { sensitivity: 'base' }) === 0);
        addHubArea(name);
        setAreaError(existed ? `«${name}» ya existe.` : null);
        if (!existed) setNewArea('');
    };

    const confirmDeleteBoard = async () => {
        if (!pendingDelete || deleting) return;
        setDeleting(true);
        setDeleteError(null);
        try {
            // En Pro el tablero vive también en el servidor: si no se borra allí,
            // la siguiente sincronización lo traería de vuelta.
            if (isProUser) await deleteRemoteBoard(pendingDelete.id);
            deleteBoard(pendingDelete.id);
            forgetHubBoard(pendingDelete.id);
            setPendingDelete(null);
        } catch (error) {
            setDeleteError(getApiErrorMessage(error, 'No se pudo eliminar el tablero en Pasos Pro.'));
        } finally {
            setDeleting(false);
        }
    };

    const dropSessionFile = async (area: HubArea, file: File) => {
        setDropError(null);
        try {
            const { content, fileName } = await readSessionFile(file);
            setSessionDrop({ area, content, fileName });
        } catch (error) {
            setDropError(error instanceof SessionFileError ? error.message : 'No se pudo leer el archivo.');
        }
    };

    const withDate = classroomBoards.filter(b => b.meta?.scheduledFor).length;
    const switchTab = (next: Tab) => setParams(next === 'horario' ? { vista: 'horario' } : {}, { replace: true });
    const tabClass = (active: boolean) => `inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${active ? 'bg-ink text-lme-background' : 'text-ink hover:bg-white/5'}`;

    return (
        <div className="min-h-screen bg-lme-background text-lme-text">
            <AppHeader workspaceMode="classroom" currentView={tab === 'horario' ? 'horario' : 'hub'} />
            <div className="mx-auto max-w-7xl px-4 pb-6 pt-2 sm:px-6 xl:px-8">
                <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-sub">Pasos Aula</p>
                        <h1 className="mt-1 text-3xl font-black text-ink">Hub de aula</h1>
                        <p className="mt-2 text-sm text-sub">
                            {tab === 'areas'
                                ? 'Tus áreas como tarjetas. Arrastra un tablero a otra área para reclasificarlo, o suelta un archivo .md sobre un área para crear ahí el tablero; doble clic en el nombre para renombrar.'
                                : 'Tu semana: qué área toca en cada franja y qué tablero se abre.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="inline-flex items-center gap-2 rounded-full border border-mint/30 bg-mint/10 px-4 py-2 text-sm font-semibold text-mint">
                            <LayoutGrid className="h-4 w-4" />
                            {config.areas.length} áreas · {classroomBoards.length} tableros · {withDate} con fecha
                        </div>
                        <div role="tablist" aria-label="Vista del hub" className="inline-flex rounded-xl border border-line p-1">
                            <button type="button" role="tab" aria-selected={tab === 'areas'} onClick={() => switchTab('areas')} className={tabClass(tab === 'areas')}>
                                <LayoutGrid className="h-4 w-4" /> Áreas
                            </button>
                            <button type="button" role="tab" aria-selected={tab === 'horario'} onClick={() => switchTab('horario')} className={tabClass(tab === 'horario')}>
                                <CalendarRange className="h-4 w-4" /> Horario
                            </button>
                        </div>
                    </div>
                </header>

                {tab === 'areas' ? (
                    <>
                        <form className="mb-5 flex flex-wrap items-center gap-2" onSubmit={submitArea}>
                            <label htmlFor="hub-nueva-area" className="sr-only">Nueva área</label>
                            <input
                                id="hub-nueva-area"
                                value={newArea}
                                onChange={(event) => { setNewArea(event.target.value); setAreaError(null); }}
                                placeholder="Nueva área (Lengua, Matemáticas…) y Enter"
                                maxLength={80}
                                className="w-72 max-w-full rounded-xl border border-line bg-black/20 px-3 py-2 text-sm text-ink focus:border-sky focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={!newArea.trim()}
                                className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-white/5 disabled:opacity-50"
                            >
                                <Plus className="h-4 w-4" /> Crear área
                            </button>
                            {areaError && <p role="alert" className="text-xs text-lme-danger">{areaError}</p>}
                            {dropError && <p role="alert" className="text-xs text-lme-danger">{dropError}</p>}
                        </form>

                        {config.areas.length === 0 && classroomBoards.length === 0 ? (
                            <div className="rounded-3xl border border-lme-border bg-lme-surface-alt/80 p-8 text-center text-sm text-sub">
                                Aún no hay áreas ni tableros. Escribe el nombre de un área arriba y pulsa Enter, o crea un tablero desde «Mis Tableros».
                            </div>
                        ) : (
                            <DndContext sensors={sensors} onDragEnd={onDragEnd}>
                                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                    {groups.map((group, index) => (
                                        <HubAreaCard
                                            key={group.area?.id ?? 'none'}
                                            group={group}
                                            today={today}
                                            candidates={classroomBoards.filter(b => !group.boards.includes(b))}
                                            isFirst={index === 0}
                                            isLast={index === config.areas.length - 1}
                                            onOpen={openBoard}
                                            onChangeDate={changeDate}
                                            onRemoveFromArea={(board) => setSubject(board, undefined)}
                                            onDeleteBoard={(board) => { setDeleteError(null); setPendingDelete(board); }}
                                            onAssignBoard={(board) => setSubject(board, group.area?.name)}
                                            onCreateBoard={() => { if (group.area) setCreatingIn(group.area); }}
                                            onDropSessionFile={group.area ? (file) => void dropSessionFile(group.area!, file) : undefined}
                                            onRename={(area, name) => renameHubArea(area.id, name)}
                                            onColor={(area, color) => setHubAreaColor(area.id, color)}
                                            onMove={(area, direction) => moveHubArea(area.id, direction)}
                                            onRemoveArea={setPendingAreaRemoval}
                                        />
                                    ))}
                                </div>
                            </DndContext>
                        )}
                    </>
                ) : (
                    <HubTimetable
                        config={config}
                        boards={classroomBoards}
                        onOpenBoard={openBoard}
                        onSetSlot={setHubSlot}
                        onScheduleBoard={(board, dateIso, period) => updateBoardMeta(board.id, { ...board.meta, scheduledFor: dateIso, scheduledTime: period.start })}
                        onAddPeriod={addHubPeriod}
                        onUpdatePeriod={updateHubPeriod}
                        onRemovePeriod={removeHubPeriod}
                    />
                )}
            </div>

            {pendingDelete && (
                <ConfirmDeleteDialog
                    kind="tablero"
                    names={[pendingDelete.title]}
                    warning={deleteError ?? (isProUser
                        ? 'Se borrará también en Pasos Pro con todas sus tareas. Las franjas del horario que lo abrían se quedan sin tablero.'
                        : 'Se borrará con todas sus tareas de este navegador. Las franjas del horario que lo abrían se quedan sin tablero.')}
                    busy={deleting}
                    onCancel={() => { if (!deleting) { setPendingDelete(null); setDeleteError(null); } }}
                    onConfirm={() => void confirmDeleteBoard()}
                />
            )}

            {pendingAreaRemoval && (
                <ConfirmDialog
                    title={`Eliminar el área «${pendingAreaRemoval.name}»`}
                    description="Sus tableros no se borran: pasan a «Sin asignatura». Las franjas del horario con esta área se vacían."
                    confirmLabel="Eliminar área"
                    onClose={() => setPendingAreaRemoval(null)}
                    onConfirm={() => { removeHubArea(pendingAreaRemoval.id); setPendingAreaRemoval(null); }}
                />
            )}

            {sessionDrop && (
                <AIWizardModal
                    onClose={() => setSessionDrop(null)}
                    initialInput={sessionDrop.content}
                    initialFileName={sessionDrop.fileName}
                    initialMeta={{ subject: sessionDrop.area.name }}
                />
            )}

            {creatingIn && (
                <InlineCreateDialog
                    title={`Nuevo tablero en ${creatingIn.name}`}
                    confirmLabel="Crear tablero"
                    placeholder="Título del tablero"
                    onClose={() => setCreatingIn(null)}
                    onConfirm={async (title) => {
                        createBoard(title, undefined, { meta: { subject: creatingIn.name } });
                    }}
                />
            )}
        </div>
    );
}
