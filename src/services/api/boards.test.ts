import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Board } from '../../store/boardStore';
import { syncRemoteBoard } from './boards';
import { PasosApiError } from './http';

function jsonResponse(status: number, body: unknown): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

const teamBoard = {
    id: 'board-importado',
    title: 'Elementos de la comunicación',
    columns: [],
    tasks: [],
    createdAt: 0,
    ownerId: 'luis',
    organizationId: 'org-1',
    teamId: 'team-ajeno',
    contextType: 'team',
    boardType: 'team_coordination',
} as unknown as Board;

describe('syncRemoteBoard', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('guarda como personal un tablero nuevo que heredó un equipo sin permiso', async () => {
        const bodies: Record<string, unknown>[] = [];
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
            if (init?.method === 'PUT') {
                return jsonResponse(404, { error: { code: 'board_not_found', message: 'Board not found' } });
            }
            const body = JSON.parse(String(init?.body));
            bodies.push(body);
            if (body.team_id) {
                return jsonResponse(403, { error: { code: 'board_forbidden', message: 'Insufficient permissions for this team' } });
            }
            return jsonResponse(201, { ...body, owner_id: 'luis', role: 'owner' });
        });
        vi.stubGlobal('fetch', fetchMock);

        const remote = await syncRemoteBoard(teamBoard);

        expect(bodies).toHaveLength(2);
        expect(bodies[1]).toMatchObject({ team_id: null, organization_id: null, context_type: 'personal' });
        expect(remote.context_type).toBe('personal');
    });

    it('no toca los tableros personales: el 403 se propaga', async () => {
        vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => (
            init?.method === 'PUT'
                ? jsonResponse(404, {})
                : jsonResponse(403, { error: { code: 'csrf_failed', message: 'CSRF token missing or invalid' } })
        )));

        const personal = { ...teamBoard, organizationId: undefined, teamId: undefined, contextType: 'personal' } as Board;
        await expect(syncRemoteBoard(personal)).rejects.toBeInstanceOf(PasosApiError);
        // El docente ve el motivo en castellano, no el texto del servidor.
        await expect(syncRemoteBoard(personal)).rejects.toThrow('La sesión ha caducado');
    });
});
