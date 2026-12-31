import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
    cleanup();
    localStorage.clear();
    sessionStorage.clear();
});

// Las pruebas no salen a la red. Sin esto, un componente que llame a `fetch`
// sin simularlo consulta servicios reales (el asistente de Markdown preguntaba
// a ARASAAC) y la prueba pasa o falla según la latencia. Quien necesite una
// respuesta la simula con `vi.stubGlobal('fetch', …)`; `vi.unstubAllGlobals()`
// vuelve a este guardián, no al `fetch` real.
globalThis.fetch = vi.fn(async (entrada: RequestInfo | URL) => {
    throw new TypeError(`Sin red en las pruebas: simula fetch para ${String(entrada)}`);
}) as typeof fetch;

if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    });
}

if (!window.scrollTo) {
    window.scrollTo = vi.fn();
}

if (!window.URL.createObjectURL) {
    window.URL.createObjectURL = vi.fn(() => 'blob:test-url');
}

if (!window.URL.revokeObjectURL) {
    window.URL.revokeObjectURL = vi.fn();
}

if (window.HTMLCanvasElement) {
    Object.defineProperty(window.HTMLCanvasElement.prototype, 'getContext', {
        writable: true,
        value: vi.fn(() => null) as unknown as HTMLCanvasElement['getContext'],
    });
}

if (!globalThis.crypto?.randomUUID) {
    Object.defineProperty(globalThis, 'crypto', {
        value: {
            ...globalThis.crypto,
            randomUUID: () => 'test-random-uuid',
        },
    });
}

class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
}

class IntersectionObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
        return [];
    }
}

Object.defineProperty(window, 'ResizeObserver', {
    writable: true,
    value: ResizeObserverMock,
});

Object.defineProperty(window, 'IntersectionObserver', {
    writable: true,
    value: IntersectionObserverMock,
});
