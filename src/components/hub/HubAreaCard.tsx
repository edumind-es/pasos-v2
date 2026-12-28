/*
 * Tarjeta de un área del hub: cabecera con su color, nombre editable en
 * línea, menú de acciones y la lista de tableros que contiene.
 */
import { useRef, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Board, HubArea } from '../../store/types';
import { contrastText, type AreaGroup } from '../../utils/hubAula';
import { dragCarriesFiles, pickSessionFile } from '../../utils/sessionFile';
import { KebabMenu } from '../KebabMenu';
import { HubBoardCard } from './HubBoardCard';
import { HubColorPicker } from './HubColorPicker';

interface Props {
    group: AreaGroup;
    today: string;
    /** Tableros que no están en esta área y se pueden traer con el desplegable. */
    candidates: Board[];
    isFirst: boolean;
    isLast: boolean;
    onOpen: (board: Board) => void;
    onChangeDate: (board: Board, value: string) => void;
    onRemoveFromArea: (board: Board) => void;
    onDeleteBoard: (board: Board) => void;
    onAssignBoard: (board: Board) => void;
    onCreateBoard: () => void;
    /** Un archivo de sesión (.md) soltado sobre el área: se crea el tablero dentro de ella. */
    onDropSessionFile?: (file: File) => void;
    onRename: (area: HubArea, name: string) => void;
    onColor: (area: HubArea, color: string) => void;
    onMove: (area: HubArea, direction: -1 | 1) => void;
    onRemoveArea: (area: HubArea) => void;
}

export function HubAreaCard({
    group, today, candidates, isFirst, isLast,
    onOpen, onChangeDate, onRemoveFromArea, onDeleteBoard, onAssignBoard, onCreateBoard, onDropSessionFile,
    onRename, onColor, onMove, onRemoveArea,
}: Props) {
    const area = group.area;
    const dropId = area ? `area:${area.id}` : 'area:none';
    const { setNodeRef, isOver } = useDroppable({ id: dropId, data: { areaId: area?.id ?? null } });
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(group.label);
    // Arrastre nativo de archivos (distinto del de tableros, que lleva dnd-kit).
    const [fileOver, setFileOver] = useState(false);
    const fileDepthRef = useRef(0);
    const acceptsFiles = Boolean(area && onDropSessionFile);

    const onFileDragEnter = (event: React.DragEvent) => {
        if (!acceptsFiles || !dragCarriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        fileDepthRef.current += 1;
        setFileOver(true);
    };
    const onFileDragOver = (event: React.DragEvent) => {
        if (!acceptsFiles || !dragCarriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
    };
    const onFileDragLeave = () => {
        fileDepthRef.current = Math.max(0, fileDepthRef.current - 1);
        if (fileDepthRef.current === 0) setFileOver(false);
    };
    const onFileDrop = (event: React.DragEvent) => {
        if (!acceptsFiles || !dragCarriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        fileDepthRef.current = 0;
        setFileOver(false);
        const file = pickSessionFile(event.dataTransfer);
        if (file) onDropSessionFile?.(file);
    };

    const headerColor = area?.color ?? '#8a8377';
    const textColor = contrastText(headerColor);

    const commitRename = () => {
        setEditing(false);
        if (area && draft.trim() && draft.trim() !== area.name) onRename(area, draft);
        else setDraft(group.label);
    };

    return (
        <section
            ref={setNodeRef}
            aria-label={`Área ${group.label}`}
            data-testid="hub-area"
            className={`relative flex flex-col overflow-hidden rounded-3xl border-2 transition-colors ${isOver || fileOver ? 'border-sky bg-sky/5' : 'border-lme-border bg-lme-surface-alt/80'}`}
            style={!isOver && !fileOver ? { borderColor: `${headerColor}66` } : undefined}
            onDragEnter={onFileDragEnter}
            onDragOver={onFileDragOver}
            onDragLeave={onFileDragLeave}
            onDrop={onFileDrop}
        >
            {fileOver && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-sky/10 backdrop-blur-[1px]">
                    <p className="rounded-full border border-sky bg-lme-surface px-4 py-2 text-sm font-bold text-ink shadow-lg">
                        Suelta el .md para crear el tablero en {group.label}
                    </p>
                </div>
            )}
            {/* Es un div y no <header>: el modo e-ink fuerza fondo de papel a todo <header> y <h2>. */}
            <div className="flex items-center gap-2 px-4 py-3" style={{ backgroundColor: headerColor, color: textColor }}>
                {area && <HubColorPicker areaName={area.name} color={area.color} onChange={(color) => onColor(area, color)} />}
                {area && editing ? (
                    <input
                        value={draft}
                        autoFocus
                        maxLength={80}
                        aria-label={`Nuevo nombre de ${area.name}`}
                        onChange={(event) => setDraft(event.target.value)}
                        onBlur={commitRename}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') commitRename();
                            if (event.key === 'Escape') { setDraft(group.label); setEditing(false); }
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-white/40 bg-white/20 px-2 py-1 text-base font-black outline-none"
                        style={{ color: textColor }}
                    />
                ) : (
                    <div
                        role="heading"
                        aria-level={2}
                        className="min-w-0 flex-1 truncate text-lg font-black"
                        title={area ? 'Doble clic para renombrar' : undefined}
                        onDoubleClick={() => { if (area) { setDraft(area.name); setEditing(true); } }}
                    >
                        {group.label}
                    </div>
                )}
                <span className="shrink-0 rounded-full bg-black/15 px-2 py-0.5 text-xs font-bold">{group.boards.length}</span>
                {area && (
                    <KebabMenu
                        ariaLabel={`Acciones del área ${area.name}`}
                        items={[
                            { label: 'Renombrar', icon: <Pencil className="h-4 w-4" />, onClick: () => { setDraft(area.name); setEditing(true); } },
                            ...(!isFirst ? [{ label: 'Subir', icon: <ArrowUp className="h-4 w-4" />, onClick: () => onMove(area, -1) }] : []),
                            ...(!isLast ? [{ label: 'Bajar', icon: <ArrowDown className="h-4 w-4" />, onClick: () => onMove(area, 1) }] : []),
                            { label: 'Eliminar área', icon: <Trash2 className="h-4 w-4" />, danger: true, onClick: () => onRemoveArea(area) },
                        ]}
                        note="Eliminar el área no borra sus tableros: pasan a «Sin asignatura»."
                    />
                )}
            </div>

            <div className="flex-1 space-y-3 p-3">
                {group.boards.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-line/70 px-3 py-4 text-center text-xs text-sub">
                        {area ? 'Arrastra aquí un tablero o un archivo .md, o añádelo abajo.' : 'Todos los tableros tienen área.'}
                    </p>
                )}
                {group.boards.map(board => (
                    <HubBoardCard
                        key={board.id}
                        board={board}
                        today={today}
                        inArea={Boolean(area)}
                        onOpen={() => onOpen(board)}
                        onChangeDate={(value) => onChangeDate(board, value)}
                        onRemoveFromArea={() => onRemoveFromArea(board)}
                        onDelete={() => onDeleteBoard(board)}
                    />
                ))}
            </div>

            {area && (
                <footer className="flex items-center gap-2 border-t border-line/60 px-3 py-2">
                    <label className="sr-only" htmlFor={`hub-add-${area.id}`}>Añadir tablero existente a {area.name}</label>
                    <select
                        id={`hub-add-${area.id}`}
                        value=""
                        onChange={(event) => {
                            const board = candidates.find(b => b.id === event.target.value);
                            if (board) onAssignBoard(board);
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-line bg-black/20 px-2 py-1.5 text-xs text-ink focus:border-sky focus:outline-none"
                    >
                        <option value="">Añadir tablero existente…</option>
                        {candidates.map(board => (
                            <option key={board.id} value={board.id}>{board.title}</option>
                        ))}
                    </select>
                    <button
                        type="button"
                        onClick={onCreateBoard}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-white/5"
                    >
                        <Plus className="h-3.5 w-3.5" /> Nuevo
                    </button>
                </footer>
            )}
        </section>
    );
}
