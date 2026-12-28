import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';

/**
 * Una sola palabra, ELIMINAR, habilita el borrado: antes había que teclear
 * el nombre completo de la organización, y con varios tableros eso eran
 * tantos diálogos idénticos como tableros.
 */
function montar(names: string[], onConfirm = vi.fn(), recoverable = false) {
    render(
        <ConfirmDeleteDialog
            kind="tablero"
            names={names}
            warning="Se archivará."
            recoverable={recoverable}
            onCancel={vi.fn()}
            onConfirm={onConfirm}
        />
    );
    return {
        onConfirm,
        caja: screen.getByLabelText(/escribe/i),
        boton: screen.getByRole('button', { name: /^eliminar/i }),
    };
}

describe('ConfirmDeleteDialog', () => {
    it('arranca con el botón deshabilitado', () => {
        const { boton } = montar(['Rutina de la mañana']);
        expect(boton).toBeDisabled();
    });

    it('se habilita al escribir ELIMINAR, en cualquier combinación de mayúsculas', async () => {
        const { caja, boton } = montar(['Rutina de la mañana']);
        await userEvent.type(caja, 'eliminar');
        expect(boton).toBeEnabled();
    });

    it('rechaza el nombre del elemento: ya no es lo que se pide', async () => {
        const { caja, boton } = montar(['Rutina de la mañana']);
        await userEvent.type(caja, 'Rutina de la mañana');
        expect(boton).toBeDisabled();
    });

    it('confirma con Enter cuando la palabra es correcta', async () => {
        const { caja, onConfirm } = montar(['Rutina de la mañana']);
        await userEvent.type(caja, 'ELIMINAR{Enter}');
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('con varios nombres lista todos y pide la palabra una sola vez', async () => {
        const { caja, boton, onConfirm } = montar(['Tablero A', 'Tablero B', 'Tablero C']);
        expect(screen.getByRole('heading', { name: 'Eliminar 3 tableros' })).toBeInTheDocument();
        expect(screen.getByText('· Tablero B')).toBeInTheDocument();
        await userEvent.type(caja, 'ELIMINAR');
        expect(boton).toHaveTextContent('Eliminar 3');
        await userEvent.click(boton);
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('si es recuperable no habla de acción irreversible', () => {
        montar(['Equipo de ciclo'], vi.fn(), true);
        expect(screen.queryByText(/irreversible/i)).toBeNull();
        expect(screen.getByText(/recuperable/i)).toBeInTheDocument();
    });
});
