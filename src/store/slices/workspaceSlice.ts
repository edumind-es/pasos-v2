/*
 * Slice de workspace: tema visual, estado de sincronización Pro,
 * contexto organización/equipo.
 */
import type { StateCreator } from 'zustand';
import type { ThemeName } from '../../utils/themes';
import type { ProSyncState, VisualMode } from '../types';
import type { AppState } from '../boardStore';

/** Un tablero que el servidor rechazó al sincronizar, con el motivo. */
export interface ProSyncFailure {
    boardId: string;
    title: string;
    message: string;
    status: number | null;
}

export interface WorkspaceSlice {
    currentTheme: ThemeName;
    visualMode: VisualMode;
    proSyncState: ProSyncState;
    lastProSyncAt: string | null;
    lastProSyncError: string | null;
    proSyncFailures: ProSyncFailure[];
    currentOrganizationId: string | null;
    currentTeamId: string | null;

    setTheme: (theme: ThemeName) => void;
    setVisualMode: (mode: VisualMode) => void;
    setProSyncStatus: (status: ProSyncState, options?: { at?: string | null; error?: string | null }) => void;
    setProSyncFailures: (failures: ProSyncFailure[]) => void;
    setCurrentOrganization: (organizationId: string | null) => void;
    setCurrentTeam: (teamId: string | null) => void;
    clearWorkspaceContext: () => void;
}

export const createWorkspaceSlice: StateCreator<AppState, [['zustand/persist', unknown]], [], WorkspaceSlice> = (set) => ({
    currentTheme: 'professional',
    visualMode: 'eink',
    proSyncState: 'idle',
    lastProSyncAt: null,
    lastProSyncError: null,
    proSyncFailures: [],
    currentOrganizationId: null,
    currentTeamId: null,

    setTheme: (theme) => set({ currentTheme: theme }),
    setVisualMode: (mode) => set({ visualMode: mode }),
    setProSyncStatus: (status, options) => set({
        proSyncState: status,
        lastProSyncAt: options?.at ?? null,
        lastProSyncError: options?.error ?? null,
    }),
    setProSyncFailures: (failures) => set({ proSyncFailures: failures }),
    setCurrentOrganization: (organizationId) => set({
        currentOrganizationId: organizationId,
        currentTeamId: null,
    }),
    setCurrentTeam: (teamId) => set({ currentTeamId: teamId }),
    clearWorkspaceContext: () => set({
        currentOrganizationId: null,
        currentTeamId: null,
    }),
});
