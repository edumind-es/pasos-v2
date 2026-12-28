import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Building2, CalendarClock, Copy, GraduationCap, LayoutGrid, Lock, Plus, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore, type Board } from '../store/boardStore';
import { AppHeader } from '../components/AppHeader';
import { useLogout } from '../hooks/useLogout';
import { getBoardWorkspacePath } from '../utils/workspaceRoutes';
import { LOCAL_HUB_OWNER } from '../store/slices/hubSlice';
import { contrastText, emptyHubConfig, normalizeHubConfig, todayAgenda, type TodayAgendaEntry } from '../utils/hubAula';

function formatDate(timestamp: number): string {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

function BoardCard({ board, onOpen }: { board: Board; onOpen: (board: Board) => void }) {
    const doneColumnIds = new Set(
        board.columns
            .filter(c => /terminado|hecho/i.test(c.title))
            .map(c => c.id),
    );
    const done = board.tasks.filter(t => doneColumnIds.has(t.columnId)).length;
    return (
        <button
            type="button"
            onClick={() => onOpen(board)}
            className="group text-left rounded-2xl border border-lme-border bg-lme-surface p-4 transition-all hover:border-sky/60 hover:bg-sky/5"
        >
            <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 truncate text-base font-bold text-ink">{board.title}</p>
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-sub opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <p className="mt-2 text-xs text-sub">
                {board.tasks.length} tarea{board.tasks.length === 1 ? '' : 's'}
                {board.tasks.length > 0 && ` · ${done} hecha${done === 1 ? '' : 's'}`}
                {' · '}{formatDate(board.createdAt)}
            </p>
        </button>
    );
}

/** Una franja de la agenda de hoy: hora, área con su color y el tablero que se abre. */
function AgendaRow({ entry, onOpen }: { entry: TodayAgendaEntry; onOpen: (board: Board) => void }) {
    const isNow = entry.status === 'ahora';
    const color = entry.area?.color ?? '#8a8377';
    return (
        <li
            data-testid="agenda-franja"
            data-status={entry.status}
            className={`flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 ${isNow ? 'border-ink bg-lme-surface shadow-md' : 'border-lme-border bg-lme-background'} ${entry.status === 'pasada' ? 'opacity-60' : ''}`}
        >
            <span className="w-24 shrink-0 font-mono text-sm font-bold text-ink">{entry.period.start}–{entry.period.end}</span>
            <span
                className="rounded-full px-3 py-1 text-xs font-black"
                style={{ backgroundColor: color, color: contrastText(color) }}
            >
                {entry.area?.name ?? 'Sin área'}
            </span>
            {isNow && <span className="rounded-full bg-mint/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-mint">Ahora</span>}
            {entry.board ? (
                <button
                    type="button"
                    onClick={() => onOpen(entry.board!)}
                    className={`ml-auto inline-flex min-w-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors ${isNow ? 'bg-ink text-lme-background hover:opacity-90' : 'border border-line text-ink hover:bg-white/5'}`}
                >
                    <span className="truncate">{entry.board.title}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
            ) : (
                <Link to="/aula/hub?vista=horario" className="ml-auto text-xs text-sub underline underline-offset-2 hover:text-ink">
                    Sin tablero · elegir en el horario
                </Link>
            )}
        </li>
    );
}

/**
 * Inicio: lo que toca hoy según el horario del hub, los tableros del docente
 * a un clic, y las dos formas de empezar uno nuevo.
 */
export default function WorkspaceHomeView() {
    const { boards, currentUser, hubByUser, setActiveBoard } = useStore();
    const navigate = useNavigate();
    const handleLogout = useLogout();
    const [copied, setCopied] = useState(false);
    const isProUser = currentUser?.mode === 'pro';
    // La agenda se recalcula cada minuto para que «Ahora» siga a la clase.
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 60_000);
        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        if (!copied) return undefined;
        const timer = window.setTimeout(() => setCopied(false), 1800);
        return () => window.clearTimeout(timer);
    }, [copied]);

    const classroomBoards = useMemo(
        () => boards
            .filter((board) => !board.organizationId && !board.teamId && board.ownerId === currentUser?.id)
            .sort((a, b) => b.createdAt - a.createdAt),
        [boards, currentUser?.id],
    );
    const organizationBoards = useMemo(
        () => boards
            .filter((board) => Boolean(board.organizationId || board.teamId))
            .sort((a, b) => b.createdAt - a.createdAt),
        [boards],
    );

    const hubConfig = useMemo(
        () => normalizeHubConfig(hubByUser[currentUser?.id ?? LOCAL_HUB_OWNER] ?? emptyHubConfig()),
        [hubByUser, currentUser?.id],
    );
    const agenda = useMemo(() => todayAgenda(hubConfig, boards, now), [hubConfig, boards, now]);
    const hasTimetable = Object.keys(hubConfig.slots).length > 0;

    const openBoard = (board: Board) => {
        setActiveBoard(board.id);
        navigate(getBoardWorkspacePath(board));
    };

    const handleCopyCode = async () => {
        if (!currentUser?.workspaceCode) return;
        await navigator.clipboard.writeText(currentUser.workspaceCode);
        setCopied(true);
    };

    return (
        <div className="min-h-screen bg-lme-background text-lme-text">
            <AppHeader workspaceMode={null} />

            <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 xl:px-8">
                {/* Empezar */}
                <section className="rounded-3xl border-2 border-ink bg-lme-surface p-6 sm:p-8">
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-mint">Pasos · una app de EDUmind®</p>
                    <h1 className="mt-2 text-2xl font-black text-ink sm:text-3xl">
                        Hola, {currentUser?.username ?? 'docente'}. ¿Qué toca hoy?
                    </h1>
                    {agenda.length > 0 ? (
                        <section aria-label="Agenda de hoy" className="mt-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-bold uppercase tracking-wide text-sub">
                                    {now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
                                </p>
                                <Link to="/aula/hub?vista=horario" className="inline-flex items-center gap-1 text-xs font-semibold text-sub hover:text-ink">
                                    <CalendarClock className="h-3.5 w-3.5" /> Ver la semana
                                </Link>
                            </div>
                            <ul className="mt-2 space-y-2">
                                {agenda.map(entry => (
                                    <AgendaRow key={entry.period.id} entry={entry} onOpen={openBoard} />
                                ))}
                            </ul>
                        </section>
                    ) : (
                        <p className="mt-3 text-sm text-sub">
                            {hasTimetable
                                ? 'Hoy no hay clases en tu horario.'
                                : <>Monta tu horario en el <Link to="/aula/hub?vista=horario" className="font-semibold text-ink underline underline-offset-2">hub de aula</Link> y aquí verás la clase que toca ahora con su tablero.</>}
                        </p>
                    )}
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <Link
                            to="/aula?crear=markdown"
                            className="group flex items-start gap-4 rounded-2xl border-2 border-vio/40 bg-vio/10 p-5 transition-all hover:border-vio hover:bg-vio/15"
                        >
                            <div className="rounded-xl bg-vio/20 p-3 shrink-0">
                                <Sparkles className="h-6 w-6 text-vio" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-base font-black text-ink">Crear desde Markdown</p>
                                <p className="mt-1 text-sm leading-5 text-sub">Pega la sesión generada con IA o sube el .md y tendrás el tablero listo.</p>
                            </div>
                        </Link>
                        <Link
                            to="/aula?crear=tablero"
                            className="group flex items-start gap-4 rounded-2xl border border-lme-border bg-lme-background p-5 transition-all hover:border-sky/60 hover:bg-sky/5"
                        >
                            <div className="rounded-xl bg-sky/15 p-3 shrink-0">
                                <Plus className="h-6 w-6 text-sky" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-base font-black text-ink">Nuevo tablero</p>
                                <p className="mt-1 text-sm leading-5 text-sub">Elige una plantilla (rutina, secuencia, plan individual) y añade las tareas a mano.</p>
                            </div>
                        </Link>
                    </div>
                </section>

                {/* Tableros de aula */}
                <section className="mt-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="rounded-2xl bg-sky/15 p-2.5">
                                <GraduationCap className="h-5 w-5 text-sky" />
                            </div>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wide text-sky">Pasos Aula</p>
                                <h2 className="text-xl font-black text-ink">Tus tableros</h2>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                to="/aula/hub"
                                className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-white/5"
                            >
                                <LayoutGrid className="h-4 w-4" />
                                Hub de aula
                            </Link>
                            <Link
                                to="/aula/hub?vista=horario"
                                title="Abre el horario semanal; desde cada franja se entra en su tablero"
                                className="inline-flex items-center gap-2 rounded-full border border-sky/30 bg-sky/10 px-4 py-2 text-sm font-bold text-sky transition-colors hover:bg-sky/20"
                            >
                                Entrar en Pasos Aula
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        </div>
                    </div>
                    {classroomBoards.length === 0 ? (
                        <p className="mt-4 rounded-2xl border border-dashed border-lme-border p-5 text-sm leading-6 text-sub">
                            Todavía no tienes tableros de aula. Empieza con «Crear desde Markdown» o «Nuevo tablero».
                        </p>
                    ) : (
                        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {classroomBoards.map(board => (
                                <BoardCard key={board.id} board={board} onOpen={openBoard} />
                            ))}
                        </div>
                    )}
                </section>

                {/* Claustro */}
                <section className="mt-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="rounded-2xl bg-mint/15 p-2.5">
                                <Building2 className="h-5 w-5 text-mint" />
                            </div>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wide text-mint">Pasos Claustro</p>
                                <h2 className="text-xl font-black text-ink">Organización y equipos</h2>
                            </div>
                        </div>
                        {isProUser && (
                            <Link
                                to="/organizacion"
                                className="inline-flex items-center gap-2 rounded-full border border-mint/30 bg-mint/10 px-4 py-2 text-sm font-bold text-mint transition-colors hover:bg-mint/20"
                            >
                                Entrar en Pasos Claustro
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        )}
                    </div>
                    {isProUser ? (
                        organizationBoards.length === 0 ? (
                            <p className="mt-4 rounded-2xl border border-dashed border-lme-border p-5 text-sm leading-6 text-sub">
                                Sin tableros de equipo todavía. Entra en Claustro, elige la organización y crea el primero.
                            </p>
                        ) : (
                            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {organizationBoards.map(board => (
                                    <BoardCard key={board.id} board={board} onOpen={openBoard} />
                                ))}
                            </div>
                        )
                    ) : (
                        <div className="mt-4 rounded-2xl border border-lme-border bg-lme-surface-alt/70 p-5">
                            <div className="flex items-start gap-3">
                                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sub" />
                                <div className="text-sm leading-6 text-sub">
                                    <p className="font-semibold text-ink">Compartir con la clase y Claustro necesitan cuenta Pro, gratuita.</p>
                                    <p>Tus tableros locales siguen en este navegador; puedes volver a ellos cuando quieras.</p>
                                    <button
                                        type="button"
                                        onClick={() => void handleLogout()}
                                        className="mt-3 inline-flex items-center gap-2 rounded-full border border-mint/30 bg-mint/10 px-4 py-2 text-sm font-bold text-mint transition-colors hover:bg-mint/20"
                                    >
                                        Entrar con EDUmind Pro
                                        <ArrowRight className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </section>

                {/* Cuenta */}
                {currentUser?.workspaceCode && (
                    <section className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-lme-border bg-lme-surface p-4">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wide text-sub">Tu código de usuario</p>
                            <p className="mt-1 font-mono text-base font-bold tracking-[0.16em] text-mint">{currentUser.workspaceCode}</p>
                            <p className="mt-1 text-xs text-sub">Dáselo a quien te invite a un equipo de claustro.</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => void handleCopyCode()}
                            className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-2 text-xs font-semibold text-sub transition-colors hover:bg-white/5 hover:text-ink"
                        >
                            <Copy className="h-3.5 w-3.5" />
                            {copied ? 'Copiado' : 'Copiar'}
                        </button>
                    </section>
                )}

                <div className="mt-8 flex items-center justify-center gap-3">
                    <img src="/icons/edumind_logo.png" alt="EDUmind" className="w-6 h-6 rounded-lg" />
                    <p className="text-xs text-sub">
                        Pasos es una app de <strong className="text-ink">EDUmind</strong> · Luis Vilela Acuña
                        <span className="mx-2">·</span>
                        <a href="https://edumind.es" target="_blank" rel="noreferrer noopener" className="underline underline-offset-2 hover:opacity-80 transition-opacity">
                            edumind.es
                        </a>
                    </p>
                </div>
            </div>
        </div>
    );
}
