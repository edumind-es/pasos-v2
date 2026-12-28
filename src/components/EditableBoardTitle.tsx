import { useState } from 'react';
import type { Board } from '../store/boardStore';

interface Props {
    board: Board;
    onSave: (title: string) => void;
    /** Clases de tamaño y color; por defecto, el estilo discreto de la cabecera. */
    className?: string;
}

const DEFAULT_CLASSES = 'text-sm text-sub font-medium truncate max-w-[200px]';

export function EditableBoardTitle({ board, onSave, className = DEFAULT_CLASSES }: Props) {
    const [isEditing, setIsEditing] = useState(false);
    const [draft, setDraft] = useState(board.title);

    const handleSave = () => {
        const next = draft.trim();
        if (!next) { setDraft(board.title); setIsEditing(false); return; }
        if (next !== board.title) onSave(next);
        setDraft(next);
        setIsEditing(false);
    };

    if (isEditing) {
        return (
            <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={handleSave}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave();
                    if (e.key === 'Escape') { setDraft(board.title); setIsEditing(false); }
                }}
                className={`${className} bg-black/20 border border-line rounded-md px-2 py-1 w-full max-w-md focus:outline-none focus:border-mint`}
                autoFocus
                aria-label="Nombre del tablero"
            />
        );
    }

    return (
        <button
            type="button"
            onClick={() => { setDraft(board.title); setIsEditing(true); }}
            className={`${className} text-left hover:text-mint transition-colors`}
            title="Cambiar nombre del tablero"
        >
            {board.title}
        </button>
    );
}
