import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Board } from '../store/boardStore';
import { clearSharedBoards } from '../utils/shareCode';

const createRemoteShare = vi.fn();
const syncRemoteBoard = vi.fn();

vi.mock('../services/pasosApi', () => ({
    createRemoteShare: (...args: unknown[]) => createRemoteShare(...args),
    syncRemoteBoard: (...args: unknown[]) => syncRemoteBoard(...args),
    getApiErrorMessage: (_e: unknown, fallback: string) => fallback,
}));
vi.mock('../services/appTelemetry', () => ({ logAppEvent: vi.fn() }));

import { useShareBoard, DEFAULT_SHARE_TTL_HOURS } from './useShareBoard';

const board: Board = {
    id: 'board-1',
    title: 'Equilibrios',
    ownerId: 'docente',
    contextType: 'personal',
    columns: [],
    tasks: [],
    createdAt: Date.now(),
};

function futureIso(hours: number): string {
    return new Date(Date.now() + hours * 3_600_000).toISOString();
}

/**
 * El código de clase vigente se reutiliza: abrir «Compartir» varias veces no
 * debe acumular códigos en el servidor. «Nuevo código» sí crea otro, con la
 * duración elegida.
 */
describe('useShareBoard (Pro)', () => {
    beforeEach(() => {
        clearSharedBoards();
        createRemoteShare.mockReset();
        syncRemoteBoard.mockReset().mockResolvedValue({ id: board.id, title: board.title });
        createRemoteShare.mockImplementation(async (_id: string, ttl: number) => ({
            code: ttl === 24 ? 'DIA-0001' : 'SEM-0007',
            permission: 'viewer',
            expires_at: futureIso(ttl),
            url: '',
        }));
    });

    it('crea el código la primera vez y lo reutiliza después', async () => {
        const { result } = renderHook(() => useShareBoard({ currentBoard: board, activeBoardId: board.id, isProUser: true }));

        await act(async () => { await result.current.handleShare(); });
        expect(createRemoteShare).toHaveBeenCalledTimes(1);
        expect(createRemoteShare).toHaveBeenCalledWith(board.id, DEFAULT_SHARE_TTL_HOURS);
        expect(result.current.shareCode).toBe('SEM-0007');

        await act(async () => { await result.current.handleShare(); });
        expect(createRemoteShare).toHaveBeenCalledTimes(1);
        expect(result.current.shareCode).toBe('SEM-0007');
    });

    it('«Nuevo código» genera otro con la duración elegida', async () => {
        const { result } = renderHook(() => useShareBoard({ currentBoard: board, activeBoardId: board.id, isProUser: true }));
        await act(async () => { await result.current.handleShare(); });
        await act(async () => { await result.current.handleRegenerate(24); });
        expect(createRemoteShare).toHaveBeenLastCalledWith(board.id, 24);
        expect(result.current.shareCode).toBe('DIA-0001');
    });

    it('sin cuenta Pro no llama al servidor y avisa de que hace falta', async () => {
        const { result } = renderHook(() => useShareBoard({ currentBoard: board, activeBoardId: board.id, isProUser: false }));
        await act(async () => { await result.current.handleShare(); });
        expect(result.current.requiresPro).toBe(true);
        expect(result.current.shareCode).toBeNull();
        expect(createRemoteShare).not.toHaveBeenCalled();
    });
});
