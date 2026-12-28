import { describe, expect, it } from 'vitest';
import { compareByScheduledFor, formatBoardMeta, formatScheduledFor, isIsoDate, normalizeBoardMeta } from './boardMeta';

describe('boardMeta', () => {
    it('normaliza espacios, descarta vacíos y devuelve undefined si no queda nada', () => {
        expect(normalizeBoardMeta({ subject: '  Lengua  ', group: '', unit: '   ' })).toEqual({ subject: 'Lengua' });
        expect(normalizeBoardMeta({ subject: ' ', scheduledFor: '' })).toBeUndefined();
        expect(normalizeBoardMeta(undefined)).toBeUndefined();
    });

    it('solo acepta fechas ISO reales', () => {
        expect(isIsoDate('2026-10-06')).toBe(true);
        expect(isIsoDate('2026-02-30')).toBe(false);
        expect(isIsoDate('6/10/2026')).toBe(false);
        expect(normalizeBoardMeta({ scheduledFor: 'lunes' })).toBeUndefined();
    });

    it('formatea la fecha en castellano corto', () => {
        expect(formatScheduledFor('2026-10-06')).toBe('mar 6 oct');
        expect(formatScheduledFor('nada')).toBe('');
    });

    it('compone el chip con lo que haya', () => {
        expect(formatBoardMeta({ subject: 'Lengua', group: '3.º A', scheduledFor: '2026-10-06' })).toBe('Lengua · 3.º A · mar 6 oct');
        expect(formatBoardMeta({ unit: 'UD 2' })).toBe('');
        expect(formatBoardMeta(undefined)).toBe('');
    });

    it('ordena por fecha y deja sin fecha al final', () => {
        const lista = [{ scheduledFor: '2026-10-13' }, undefined, { scheduledFor: '2026-10-06' }];
        expect([...lista].sort(compareByScheduledFor)).toEqual([
            { scheduledFor: '2026-10-06' }, { scheduledFor: '2026-10-13' }, undefined,
        ]);
    });
});
