import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WorkspaceHomeView from './WorkspaceHomeView';
import { useStore, type Board } from '../store/boardStore';
import { normalizeHubConfig } from '../utils/hubAula';

function tablero(id: string, meta: Board['meta']): Board {
    return { id, title: id, ownerId: 'docente', columns: [], tasks: [], createdAt: 1, meta };
}

function montar(boards: Board[], slots: Record<string, { areaId?: string; boardId?: string }>) {
    useStore.setState({
        boards,
        activeBoardId: null,
        currentUser: { id: 'docente', username: 'Luis', role: 'teacher', mode: 'express' },
        hubByUser: {
            docente: normalizeHubConfig({
                areas: [{ id: 'L', name: 'Lengua', color: '#e8613f', order: 0 }],
                periods: [{ id: 'p1', start: '09:00', end: '09:50' }, { id: 'p2', start: '09:50', end: '10:40' }],
                slots,
            }),
        },
    });
    render(<MemoryRouter><WorkspaceHomeView /></MemoryRouter>);
}

describe('WorkspaceHomeView · agenda de hoy', () => {
    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        vi.setSystemTime(new Date(2026, 9, 15, 10, 0)); // jueves 15 oct, 10:00
    });
    afterEach(() => vi.useRealTimers());

    it('muestra las franjas de hoy, marca la de ahora y abre su tablero', async () => {
        montar(
            [tablero('Dictado', { subject: 'Lengua', scheduledFor: '2026-10-15' })],
            { 'p1:4': { areaId: 'L' }, 'p2:4': { areaId: 'L' } },
        );
        const agenda = screen.getByRole('region', { name: 'Agenda de hoy' });
        const franjas = within(agenda).getAllByTestId('agenda-franja');
        expect(franjas).toHaveLength(2);
        expect(franjas[0]).toHaveAttribute('data-status', 'pasada');
        expect(franjas[1]).toHaveAttribute('data-status', 'ahora');
        expect(franjas[1]).toHaveTextContent('Ahora');
        // El tablero con fecha de hoy y sin hora va a la primera franja de su área.
        await userEvent.click(within(franjas[0]).getByRole('button', { name: /Dictado/ }));
        expect(useStore.getState().activeBoardId).toBe('Dictado');
        expect(franjas[1]).toHaveTextContent('Sin tablero');
    });

    it('sin horario invita a montarlo', () => {
        montar([], {});
        expect(screen.getByText(/Monta tu horario/)).toBeInTheDocument();
    });
});
