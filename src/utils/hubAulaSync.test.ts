import { describe, expect, it } from 'vitest';
import { emptyHubConfig, fingerprintHub, hubHasContent, mergeHubConfigs, normalizeHubConfig } from './hubAula';
import { mapRemoteHubToLocal } from '../services/api/hub';
import type { HubConfig } from '../store/types';

function hub(nombre: string, updatedAt?: number): HubConfig {
    return normalizeHubConfig({
        areas: [{ id: 'a1', name: nombre, color: '#e8613f', order: 0 }],
        periods: [{ id: 'p1', start: '09:00', end: '09:50' }],
        slots: { 'p1:1': { areaId: 'a1', boardId: 'b1' } },
        updatedAt,
    });
}

describe('fusión del hub entre dispositivos', () => {
    it('sin nada en el servidor se queda el local', () => {
        expect(mergeHubConfigs(hub('Lengua', 10), null)).toEqual({ config: hub('Lengua', 10), source: 'local' });
    });

    it('gana el más reciente', () => {
        expect(mergeHubConfigs(hub('Lengua', 10), hub('Mates', 20)).source).toBe('remote');
        expect(mergeHubConfigs(hub('Lengua', 30), hub('Mates', 20)).source).toBe('local');
    });

    it('un local sin marca de tiempo (versión antigua) cede ante el servidor', () => {
        expect(mergeHubConfigs(hub('Lengua'), hub('Mates', 5)).source).toBe('remote');
    });

    it('un local vacío nunca pisa al servidor aunque sea más nuevo', () => {
        const vacio = { ...emptyHubConfig(), updatedAt: 99 };
        expect(hubHasContent(vacio)).toBe(false);
        expect(mergeHubConfigs(vacio, hub('Mates', 5)).source).toBe('remote');
    });

    it('la huella ignora la marca de tiempo', () => {
        expect(fingerprintHub(hub('Lengua', 1))).toBe(fingerprintHub(hub('Lengua', 2)));
        expect(fingerprintHub(hub('Lengua', 1))).not.toBe(fingerprintHub(hub('Mates', 1)));
    });

    it('convierte la respuesta del servidor y limpia celdas con nulos', () => {
        expect(mapRemoteHubToLocal({ config: null, updated_at: null })).toBeNull();
        const local = mapRemoteHubToLocal({
            config: {
                areas: [{ id: 'a1', name: 'Lengua', color: '#E8613F', order: 0 }],
                periods: [{ id: 'p1', start: '09:00', end: '09:50' }],
                slots: { 'p1:1': { areaId: 'a1', boardId: null } },
            },
            updated_at: '2026-10-14T10:00:00Z',
        });
        expect(local?.areas[0].color).toBe('#e8613f');
        expect(local?.slots).toEqual({ 'p1:1': { areaId: 'a1' } });
        expect(local?.updatedAt).toBe(Date.parse('2026-10-14T10:00:00Z'));
    });
});
