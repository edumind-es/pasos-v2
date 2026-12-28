import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BoardSwitcherButton } from './BoardSwitcherButton';
import { useStore, type Board } from '../store/boardStore';

/*
 * «Mis Tableros» concentra crear, cambiar y eliminar. Eliminar es por
 * selección múltiple: «Gestionar» muestra casillas, solo en los tableros
 * propios, y un único botón entrega la selección al diálogo de confirmación.
 */

function tablero(partial: Partial<Board>): Board {
    return {
        id: 'b1',
        title: 'Lengua',
        ownerId: 'docente',
        columns: [],
        tasks: [],
        createdAt: 1,
        ...partial,
    };
}

const propios = [tablero({ id: 'b1', title: 'Lengua' }), tablero({ id: 'b2', title: 'Equilibrios' })];
const ajeno = tablero({ id: 'b3', title: 'Equipo ciclo', ownerId: 'otra', remoteRole: 'viewer' });

describe('BoardSwitcherButton', () => {
    it('muestra el título del tablero activo y lo incluye en el nombre accesible', () => {
        useStore.setState({ activeBoardId: 'b2' });
        render(<BoardSwitcherButton visibleBoards={propios} onCreateBoard={vi.fn()} />);
        const boton = screen.getByRole('button', { name: 'Mis Tableros: Equilibrios' });
        expect(boton).toHaveTextContent('Equilibrios');
    });

    it('con «Gestionar» se eligen varios tableros propios y se entregan de una vez', async () => {
        useStore.setState({ activeBoardId: 'b1' });
        const onDeleteBoards = vi.fn();
        render(
            <BoardSwitcherButton
                visibleBoards={[...propios, ajeno]}
                onCreateBoard={vi.fn()}
                onDeleteBoards={onDeleteBoards}
                canDeleteBoard={(b) => b.ownerId === 'docente'}
            />,
        );
        await userEvent.click(screen.getByRole('button', { name: /Mis Tableros/ }));
        await userEvent.click(screen.getByRole('button', { name: 'Gestionar' }));

        const casillas = screen.getAllByRole('checkbox');
        expect(casillas).toHaveLength(3);
        // El tablero ajeno no se puede marcar.
        expect(screen.getByRole('checkbox', { name: 'Equipo ciclo' })).toBeDisabled();

        await userEvent.click(screen.getByRole('checkbox', { name: 'Lengua' }));
        await userEvent.click(screen.getByRole('checkbox', { name: 'Equilibrios' }));
        await userEvent.click(screen.getByRole('button', { name: 'Eliminar 2 tableros' }));

        expect(onDeleteBoards).toHaveBeenCalledTimes(1);
        expect(onDeleteBoards.mock.calls[0][0].map((b: Board) => b.id)).toEqual(['b1', 'b2']);
    });

    it('sin onDeleteBoards no ofrece «Gestionar»', async () => {
        render(<BoardSwitcherButton visibleBoards={propios} onCreateBoard={vi.fn()} />);
        await userEvent.click(screen.getByRole('button', { name: /Mis Tableros/ }));
        expect(screen.queryByRole('button', { name: 'Gestionar' })).toBeNull();
        expect(screen.getByRole('button', { name: /Crear Nuevo/ })).toBeInTheDocument();
    });
});
