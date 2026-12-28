/*
 * Hub de aula: una configuración por docente, compartida entre sus dispositivos.
 */
import { requestJson } from './http';
import type { ProHubConfigResponse } from './types';
import type { HubConfig, HubSlot } from '../../store/types';
import { normalizeHubConfig } from '../../utils/hubAula';

export async function getRemoteHub(): Promise<ProHubConfigResponse> {
    return requestJson<ProHubConfigResponse>('/hub', { method: 'GET' });
}

/** Sube el hub. El servidor devuelve el que queda: puede ser otro más reciente si lo cambió otro dispositivo. */
export async function putRemoteHub(config: HubConfig, updatedAt: number): Promise<ProHubConfigResponse> {
    return requestJson<ProHubConfigResponse>('/hub', {
        method: 'PUT',
        body: JSON.stringify({
            config: {
                areas: config.areas.map(area => ({ id: area.id, name: area.name, color: area.color, order: area.order })),
                periods: config.periods.map(period => ({ id: period.id, start: period.start, end: period.end })),
                slots: Object.fromEntries(Object.entries(config.slots).map(([key, slot]) => [key, {
                    ...(slot.areaId ? { areaId: slot.areaId } : {}),
                    ...(slot.boardId ? { boardId: slot.boardId } : {}),
                }])),
            },
            updated_at: new Date(updatedAt).toISOString(),
        }),
    });
}

/** Convierte la respuesta del servidor en un `HubConfig` local (o `null` si no hay nada guardado). */
export function mapRemoteHubToLocal(response: ProHubConfigResponse): HubConfig | null {
    if (!response.config) return null;
    const slots: Record<string, HubSlot> = {};
    for (const [key, slot] of Object.entries(response.config.slots)) {
        const clean: HubSlot = {};
        if (slot.areaId) clean.areaId = slot.areaId;
        if (slot.boardId) clean.boardId = slot.boardId;
        slots[key] = clean;
    }
    const updatedAt = response.updated_at ? Date.parse(response.updated_at) : NaN;
    return normalizeHubConfig({
        areas: response.config.areas,
        periods: response.config.periods,
        slots,
        updatedAt: Number.isFinite(updatedAt) ? updatedAt : undefined,
    });
}
