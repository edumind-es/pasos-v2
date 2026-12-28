import type { BoardMeta } from '../store/boardStore';

interface Props {
    value: BoardMeta;
    onChange: (next: BoardMeta) => void;
    /** Prefijo para los `id` de los campos, por si hay dos formularios a la vez. */
    idPrefix?: string;
    autoFocus?: boolean;
}

const inputClass = 'w-full rounded-xl border border-line bg-black/20 px-4 py-3 text-ink focus:border-sky focus:outline-none';
const labelClass = 'mb-2 block text-xs font-semibold uppercase text-sub';

/**
 * Los cuatro campos de la ficha del tablero. Los usa el diálogo de crear y el
 * de editar: el hub de aula agrupa por asignatura y ordena por fecha prevista.
 */
export function BoardMetaFields({ value, onChange, idPrefix = 'board-meta', autoFocus = false }: Props) {
    const set = (key: keyof BoardMeta) => (event: React.ChangeEvent<HTMLInputElement>) => {
        onChange({ ...value, [key]: event.target.value });
    };
    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <div>
                <label htmlFor={`${idPrefix}-subject`} className={labelClass}>Asignatura</label>
                <input
                    id={`${idPrefix}-subject`}
                    value={value.subject ?? ''}
                    onChange={set('subject')}
                    className={inputClass}
                    placeholder="Ej. Lengua"
                    maxLength={80}
                    autoFocus={autoFocus}
                />
            </div>
            <div>
                <label htmlFor={`${idPrefix}-group`} className={labelClass}>Curso o grupo</label>
                <input
                    id={`${idPrefix}-group`}
                    value={value.group ?? ''}
                    onChange={set('group')}
                    className={inputClass}
                    placeholder="Ej. 3.º A"
                    maxLength={40}
                />
            </div>
            <div>
                <label htmlFor={`${idPrefix}-date`} className={labelClass}>Fecha prevista</label>
                <input
                    id={`${idPrefix}-date`}
                    type="date"
                    value={value.scheduledFor ?? ''}
                    onChange={set('scheduledFor')}
                    className={inputClass}
                />
            </div>
            <div>
                <label htmlFor={`${idPrefix}-unit`} className={labelClass}>Unidad</label>
                <input
                    id={`${idPrefix}-unit`}
                    value={value.unit ?? ''}
                    onChange={set('unit')}
                    className={inputClass}
                    placeholder="Ej. UD 2 · El cuento"
                    maxLength={120}
                />
            </div>
        </div>
    );
}
