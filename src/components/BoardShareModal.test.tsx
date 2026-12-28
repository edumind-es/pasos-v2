import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BoardShareModal } from './BoardShareModal';

function montar(overrides: Partial<Parameters<typeof BoardShareModal>[0]> = {}) {
    const props = {
        isSharing: false,
        shareCode: 'ABC-1234',
        shareError: null,
        shareExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        copied: null,
        requiresPro: false,
        accessCount: 3,
        learnerCount: 2,
        onCopy: vi.fn(),
        onRegenerate: vi.fn(),
        onClose: vi.fn(),
        ...overrides,
    };
    render(<BoardShareModal {...props} />);
    return props;
}

describe('BoardShareModal', () => {
    it('muestra el código, el enlace directo, los accesos y dibuja el QR', async () => {
        montar();
        expect(screen.getByRole('heading', { name: 'Compartir con la clase' })).toBeInTheDocument();
        expect(screen.getByText('ABC-1234')).toBeInTheDocument();
        expect(screen.getByText(/\/compartir\/ABC-1234$/)).toBeInTheDocument();
        expect(screen.getByText('3 accesos')).toBeInTheDocument();
        expect(screen.getByText('2 alumnos activos')).toBeInTheDocument();
        // El QR se genera en el navegador a partir del enlace directo.
        await waitFor(() => expect(screen.getByRole('img', { name: /QR del tablero compartido/ })).toBeInTheDocument());
    });

    it('copia código o enlace por separado y pide un código nuevo con la duración elegida', async () => {
        const props = montar();
        await userEvent.click(screen.getByRole('button', { name: 'Copiar código' }));
        expect(props.onCopy).toHaveBeenCalledWith('code');
        await userEvent.click(screen.getByRole('button', { name: 'Copiar enlace' }));
        expect(props.onCopy).toHaveBeenCalledWith('link');
        await userEvent.selectOptions(screen.getByLabelText(/cuánto dura/i), '24');
        await userEvent.click(screen.getByRole('button', { name: 'Nuevo código' }));
        expect(props.onRegenerate).toHaveBeenCalledWith(24);
    });

    it('sin cuenta Pro explica que compartir la requiere y no muestra código', () => {
        montar({ requiresPro: true, shareCode: null, onGoPro: vi.fn() });
        expect(screen.getByText(/cuenta Pro de EDUmind, gratuita/)).toBeInTheDocument();
        expect(screen.queryByText(/compartir\//)).toBeNull();
        expect(screen.getByRole('button', { name: /Entrar con EDUmind Pro/ })).toBeInTheDocument();
    });
});
