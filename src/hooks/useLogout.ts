import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store/boardStore';
import { logoutProUser } from '../services/pasosApi';
import { logAppEvent } from '../services/appTelemetry';

/**
 * Cierre de sesión único para toda la app: en Pro avisa al servidor (si falla,
 * la sesión local se cierra igual) y vuelve al login salvo en modo incrustado.
 */
export function useLogout() {
    const { currentUser, logout } = useStore();
    const navigate = useNavigate();
    const location = useLocation();

    return useCallback(async () => {
        const params = new URLSearchParams(location.search);
        const isEmbedded = params.get('embed') === '1' || params.get('board') === '1';
        if (currentUser?.mode === 'pro') {
            try {
                await logoutProUser();
            } catch {
                // El cierre local debe funcionar aunque el backend no responda.
            }
        }
        logout();
        logAppEvent({
            type: 'user_logout',
            level: 'info',
            message: 'La sesión actual se cerró correctamente.',
            metadata: { mode: currentUser?.mode ?? 'identified' },
        });
        if (!isEmbedded) {
            navigate('/login', { replace: true });
        }
    }, [currentUser?.mode, location.search, logout, navigate]);
}
