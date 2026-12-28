import { useMemo, useState } from 'react';
import { Activity, BookOpenCheck, Clock3, NotebookPen, TriangleAlert, Users } from 'lucide-react';
import type { Board, ProSyncState } from '../store/boardStore';
import { getRecentAppEvents } from '../services/appTelemetry';
import type { ProBoardInsightsResponse } from '../services/pasosApi';
import { etiquetasDeAlumnado } from '../utils/libretaDocente';

type TeacherTab = 'resumen' | 'alumnado' | 'actividad';

const TABS: { key: TeacherTab; label: string }[] = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'alumnado', label: 'Alumnado' },
    { key: 'actividad', label: 'Actividad' },
];

interface BoardInsightsPanelProps {
    board: Board | null;
    isProUser: boolean;
    proSyncState: ProSyncState;
    lastProSyncAt: string | null;
    lastProSyncError: string | null;
    remoteInsights?: ProBoardInsightsResponse | null;
    remoteInsightsLoading?: boolean;
    remoteInsightsError?: string | null;
    onSelectLearner?: (learnerKey: string) => void;
}

function formatTimestamp(value: string | null): string {
    if (!value) return 'Pendiente';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? 'Pendiente'
        : date.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Los tipos de evento del servidor, en castellano. Lo desconocido se muestra legible. */
const EVENT_LABELS: Record<string, string> = {
    accessed: 'Entró en el tablero',
    progress_updated: 'Avanzó en las tareas',
    board_completed: 'Completó el tablero',
    task_validated: 'Tarea validada',
    teacher_feedback_added: 'Comentario del docente',
    share_created: 'Código de clase creado',
    share_resolved: 'Alumno conectado',
    task_due: 'Tarea con fecha',
    assignment_due: 'Asignación con fecha',
};

function eventLabel(type: string | null | undefined): string {
    if (!type) return 'sin evento reciente';
    return EVENT_LABELS[type] ?? type.replace(/_/g, ' ');
}

/**
 * Panel docente del tablero de aula en tres pestañas: Resumen (métricas),
 * Alumnado (seguimiento individual) y Actividad (eventos recientes).
 * Sustituye a los cuatro acordeones con preferencias que había antes.
 */
export function BoardInsightsPanel({
    board,
    isProUser,
    proSyncState,
    lastProSyncAt,
    lastProSyncError,
    remoteInsights,
    remoteInsightsLoading = false,
    remoteInsightsError = null,
    onSelectLearner,
}: BoardInsightsPanelProps) {
    const [tab, setTab] = useState<TeacherTab>('resumen');
    const tasks = board?.tasks ?? [];
    const columns = board?.columns ?? [];
    const completedColumnIds = new Set(
        columns
            .filter(column => {
                const title = column.title.toLowerCase();
                return title.includes('terminado') || title.includes('hecho');
            })
            .map(column => column.id)
    );
    const completedTasks = tasks.filter(task => completedColumnIds.has(task.columnId));
    const pictogramReadyTasks = tasks.filter(task => (task.pictograms?.length ?? 0) > 0 || task.icon).length;
    const timedTasks = tasks.filter(task => Boolean(task.durationSeconds)).length;
    const recentLocalEvents = getRecentAppEvents(5);
    const recentRemoteEvents = remoteInsights?.recent_events ?? [];
    const recentEvents = recentRemoteEvents.length > 0 ? recentRemoteEvents : recentLocalEvents;
    // Etiqueta de cada alumno: el nombre anotado en este navegador si lo
    // hay, y si no el apodo calculado de su clave. El servidor no guarda
    // ningun nombre.
    const etiquetas = useMemo(() => etiquetasDeAlumnado(
        board?.id ?? '',
        remoteInsights?.learners.map((l) => l.learner_key) ?? [],
    ), [board?.id, remoteInsights]);

    const learnersNeedingHelp = remoteInsights?.learners.filter(learner => learner.help_task_count > 0).length ?? 0;
    const pendingValidationCount = remoteInsights?.learners.reduce((total, learner) => (
        total + Math.max(0, learner.completed_count - learner.validated_count)
    ), 0) ?? 0;

    const cards = [
        { label: 'Tareas totales', value: String(tasks.length), icon: NotebookPen },
        { label: 'Completadas', value: String(completedTasks.length), icon: BookOpenCheck },
        { label: 'Con pictogramas', value: `${pictogramReadyTasks}/${tasks.length || 0}`, icon: Activity },
        { label: 'Con temporizador', value: String(timedTasks), icon: Clock3 },
        ...(isProUser ? [
            { label: 'Alumnos activos', value: remoteInsights ? String(remoteInsights.learner_count) : '—', icon: Users },
            { label: 'Alumnos completados', value: remoteInsights ? String(remoteInsights.completed_learners) : '—', icon: BookOpenCheck },
            { label: 'Piden ayuda', value: remoteInsights ? String(learnersNeedingHelp) : '—', icon: TriangleAlert },
            { label: 'Pendiente validar', value: remoteInsights ? String(pendingValidationCount) : '—', icon: NotebookPen },
        ] : []),
    ];

    const helpCount = learnersNeedingHelp;

    return (
        <div className="space-y-3">
            <div role="tablist" aria-label="Panel docente" className="flex items-center gap-1 rounded-xl border border-lme-border bg-black/20 p-1">
                {TABS.map(item => {
                    const active = tab === item.key;
                    const badge = item.key === 'alumnado' && helpCount > 0 ? helpCount : null;
                    return (
                        <button
                            key={item.key}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setTab(item.key)}
                            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${active ? 'bg-sky/20 text-sky' : 'text-sub hover:text-ink'}`}
                        >
                            {item.label}
                            {badge !== null && (
                                <span className="ml-1.5 rounded-full bg-lme-danger/15 px-1.5 py-0.5 text-[11px] font-bold text-lme-danger">{badge}</span>
                            )}
                        </button>
                    );
                })}
            </div>

            {tab === 'resumen' && (
                <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                        {cards.map(({ label, value, icon: Icon }) => (
                            <div key={label} className="rounded-xl border border-lme-border bg-black/20 p-3">
                                <div className="flex items-start gap-1.5 text-sub">
                                    <Icon className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                    <span className="plate-mono leading-tight break-words min-w-0">{label}</span>
                                </div>
                                <p className="mt-2 text-2xl font-black text-ink">{value}</p>
                            </div>
                        ))}
                    </div>
                    {isProUser && (
                        <div className="rounded-xl border border-lme-border bg-black/10 p-3 text-xs text-sub space-y-1">
                            <p>
                                Sincronización: <span className="text-ink">{proSyncState === 'error' ? 'Incidencia' : proSyncState === 'syncing' ? 'Sincronizando…' : 'Al día'}</span>
                                {' · '}
                                <span className="text-ink">{formatTimestamp(lastProSyncAt)}</span>
                            </p>
                            {lastProSyncError && (
                                <p className="flex items-start gap-2 text-lme-danger/80">
                                    <TriangleAlert className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                                    <span>{lastProSyncError}</span>
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}

            {tab === 'alumnado' && (
                !isProUser ? (
                    <div className="rounded-xl border border-lme-border bg-black/20 p-4 text-sm leading-6 text-sub">
                        El seguimiento por alumno llega cuando compartes el tablero con la clase, y eso necesita una cuenta Pro (gratuita).
                    </div>
                ) : remoteInsightsError ? (
                    <div className="flex items-start gap-2 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm text-yellow-200">
                        <TriangleAlert className="mt-0.5 h-4 w-4 flex-shrink-0" />
                        <span>{remoteInsightsError}</span>
                    </div>
                ) : !remoteInsights || remoteInsights.learners.length === 0 ? (
                    <div className="rounded-xl border border-lme-border bg-black/20 p-4 text-sm leading-6 text-sub">
                        {remoteInsightsLoading
                            ? 'Cargando seguimiento…'
                            : 'Aquí verás a cada alumno en cuanto abra el tablero con el código de clase: progreso, peticiones de ayuda y evidencias.'}
                    </div>
                ) : (
                    <div className="grid gap-2">
                        {remoteInsights.learners.map(learner => (
                            <button
                                type="button"
                                key={`${learner.share_code ?? 'share'}-${learner.learner_key}`}
                                onClick={() => onSelectLearner?.(learner.learner_key)}
                                className="rounded-lg border border-lme-border bg-lme-surface/40 p-3 text-left transition-colors hover:bg-lme-surface/60"
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-ink">
                                            {etiquetas.get(learner.learner_key) ?? 'Alumno'}
                                        </p>
                                        <p className="text-xs text-sub">
                                            {formatTimestamp(learner.last_access_at)}
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-mint/10 px-2 py-1 text-xs font-bold text-mint">
                                        {learner.progress_percent}%
                                    </span>
                                </div>
                                <p className="mt-2 text-xs text-sub">
                                    {learner.completed_count}/{learner.total_tasks} tareas · {eventLabel(learner.last_event_type)}
                                </p>
                                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-sub">
                                    <span className={`rounded-full px-2 py-1 ${learner.help_task_count > 0 ? 'bg-lme-danger/15 text-lme-danger font-bold' : 'bg-white/5'}`}>
                                        Ayuda: {learner.help_task_count}
                                    </span>
                                    <span className="rounded-full bg-white/5 px-2 py-1">
                                        Evidencias: {learner.evidence_count}
                                    </span>
                                    <span className="rounded-full bg-white/5 px-2 py-1">
                                        Validadas: {learner.validated_count}
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                )
            )}

            {tab === 'actividad' && (
                <div className="rounded-xl border border-lme-border bg-black/20 p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                        <Activity className="h-4 w-4 text-sky" />
                        {recentRemoteEvents.length > 0 ? 'Actividad del alumnado' : 'Actividad reciente'}
                    </div>
                    <div className="mt-3 space-y-3">
                        {remoteInsightsLoading && recentEvents.length === 0 ? (
                            <p className="text-sm text-sub">Cargando actividad…</p>
                        ) : recentEvents.length === 0 ? (
                            <p className="text-sm text-sub">Todavía no hay actividad registrada.</p>
                        ) : (
                            recentEvents.map(event => (
                                <div key={event.id} className="border-l-2 border-lme-border pl-3">
                                    <p className="text-sm font-medium text-ink">
                                        {'message' in event ? event.message : `${event.actor_label || (event.actor_type === 'anonymous' ? 'Alumno' : event.actor_type)} · ${eventLabel(event.event_type)}`}
                                    </p>
                                    <p className="text-xs text-sub">
                                        {'createdAt' in event
                                            ? formatTimestamp(event.createdAt)
                                            : formatTimestamp(event.occurred_at)}
                                    </p>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
