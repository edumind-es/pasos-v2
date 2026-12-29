/**
 * Red de seguridad del issue #13: vistas que ajustaban su estado en un efecto y
 * ahora lo hacen en el propio render. Lo que se ve tiene que ser lo mismo.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TaskModal from '../components/TaskModal';
import { TeamMeetingPanel } from '../components/TeamMeetingPanel';
import { WorkspaceContextBar } from '../components/WorkspaceContextBar';
import Login from '../pages/Login';
import TimelineView from '../pages/TimelineView';
import { useStore, type Board } from '../store/boardStore';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

let responder: (url: string) => Response | Promise<Response>;

function tablero(id: string): Board {
    return {
        id,
        title: `Tablero ${id}`,
        ownerId: 'docente',
        createdAt: 1,
        columns: [{ id: 'c1', title: 'Pendiente', order: 0 }],
        tasks: [{ id: `t-${id}`, columnId: 'c1', title: `Tarea ${id}`, order: 0, dueDate: new Date().toISOString() }],
    } as unknown as Board;
}

const docente = { id: 'docente', username: 'Docente', role: 'teacher' as const };

beforeEach(() => {
    responder = () => json([]);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => responder(String(url))));
    useStore.setState({
        boards: [tablero('a'), tablero('b')],
        activeBoardId: 'a',
        currentUser: { ...docente, mode: 'express' },
        currentOrganizationId: null,
        currentTeamId: null,
    });
});

afterEach(() => vi.unstubAllGlobals());

describe('TaskModal', () => {
    it('rehace el formulario si la tarea cambia desde fuera y respeta lo escrito si no cambia', async () => {
        render(<TaskModal taskId="t-a" onClose={() => undefined} />);
        const titulo = screen.getByDisplayValue('Tarea a');
        await userEvent.type(titulo, ' editada');
        act(() => useStore.setState({ currentTeamId: null, boards: [...useStore.getState().boards] }));
        expect(titulo).toHaveValue('Tarea a editada');
        act(() => useStore.getState().updateTask('t-a', { title: 'Desde fuera' }));
        expect(titulo).toHaveValue('Desde fuera');
    });
});

describe('TeamMeetingPanel', () => {
    it('recupera el modo reunión guardado de cada tablero', async () => {
        localStorage.setItem('pasos-team-meeting-mode:a', '1');
        const { rerender } = render(<TeamMeetingPanel board={tablero('a')} />);
        expect(await screen.findByRole('button', { name: /salir de reunión/i })).toBeInTheDocument();
        rerender(<TeamMeetingPanel board={tablero('b')} />);
        expect(await screen.findByRole('button', { name: /entrar en reunión/i })).toBeInTheDocument();
        expect(localStorage.getItem('pasos-team-meeting-mode:a')).toBe('1');
        expect(localStorage.getItem('pasos-team-meeting-mode:b')).toBe('0');
    });
});

describe('WorkspaceContextBar', () => {
    it('carga organizaciones y equipos, y vacía los equipos al soltar la organización', async () => {
        responder = (url) => json(url.includes('/teams')
            ? [{ id: 'e1', name: 'Equipo Uno', role: 'owner', organization_id: 'o1' }]
            : [{ id: 'o1', name: 'Centro Uno', role: 'organization_admin' }]);
        useStore.setState({ currentUser: { ...docente, mode: 'pro' }, currentOrganizationId: 'o1' });
        render(<MemoryRouter><WorkspaceContextBar /></MemoryRouter>);
        expect(screen.getByText('Cargando…')).toBeInTheDocument();
        expect((await screen.findAllByText(/Equipo Uno/)).length).toBeGreaterThan(0);
        await waitFor(() => expect(screen.queryByText('Cargando…')).toBeNull());
        act(() => useStore.setState({ currentOrganizationId: null }));
        await waitFor(() => expect(screen.queryByText('Cargando…')).toBeNull());
        expect(screen.queryByText(/Equipo Uno/)).toBeNull();
        expect(screen.getAllByText(/Centro Uno/).length).toBeGreaterThan(0);
    });
});

describe('Login con ?sso=1', () => {
    function BotonSso() {
        const navigate = useNavigate();
        return <button onClick={() => navigate('/login?sso=1&next=%2F')}>aprobada en el móvil</button>;
    }

    const botonMovil = () => screen.getByRole('button', { name: /entrar con el móvil/i });

    beforeEach(() => useStore.setState({ currentUser: null }));

    it('al volver de Authentik espera cargando y, si falla, lo dice y deja reintentar', async () => {
        let fallar: (r: Response) => void = () => undefined;
        responder = () => new Promise<Response>((resolve) => { fallar = resolve; });
        render(<MemoryRouter initialEntries={['/login?sso=1']}><Login /></MemoryRouter>);
        expect(botonMovil()).toBeDisabled();
        await act(async () => fallar(json({ detail: { code: 'x', message: 'Sesión SSO no válida' } }, 401)));
        await waitFor(() => expect(botonMovil()).toBeEnabled());
    });

    it('si ?sso=1 llega con la pantalla abierta (entrada con el móvil) también pasa a cargando', async () => {
        responder = () => new Promise<Response>(() => undefined);
        render(<MemoryRouter initialEntries={['/login']}><Login /><BotonSso /></MemoryRouter>);
        expect(fetch).not.toHaveBeenCalled();
        await userEvent.click(screen.getByText('aprobada en el móvil'));
        expect(botonMovil()).toBeDisabled();
        expect(fetch).toHaveBeenCalled();
    });
});

describe('TimelineView', () => {
    it('la barra de una tarea conserva el foco cuando la vista se redibuja', async () => {
        render(<MemoryRouter><TimelineView /></MemoryRouter>);
        const barra = await screen.findByTitle(/^Tarea a —/);
        barra.focus();
        // Un cambio del almacén que no afecta a los tableros solo provoca un redibujado.
        act(() => useStore.setState({ activeBoardId: 'b' }));
        expect(screen.getByTitle(/^Tarea a —/)).toBe(barra);
        expect(barra).toHaveFocus();
    });

    it('sin equipo activo vuelve al alcance personal', async () => {
        useStore.setState({ boards: [tablero('a'), { ...tablero('b'), teamId: 'e1' }], currentTeamId: 'e1' });
        render(<MemoryRouter><TimelineView /></MemoryRouter>);
        expect(await screen.findByTitle(/^Tarea b —/)).toBeInTheDocument();
        act(() => useStore.setState({ currentTeamId: null }));
        expect(await screen.findByTitle(/^Tarea a —/)).toBeInTheDocument();
        expect(screen.queryByTitle(/^Tarea b —/)).toBeNull();
    });
});
