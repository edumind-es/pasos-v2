/*
 * Copyright (C) 2024-2026 Luis Vilela Acuña <contacto@edumind.es>
 * Author: Luis Vilela Acuña
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { useState, useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, ArrowRight, Layout, AlertCircle, Sparkles } from 'lucide-react';
import {
    isValidShareCode,
    normalizeShareCode,
    getStudentProgress,
    saveStudentProgress,
} from '../utils/shareCode';
import { logAppEvent } from '../services/appTelemetry';

const STUDENT_ALIAS_KEY = 'pasos-student-alias';

export default function AccessCodePage() {
    const [searchParams] = useSearchParams();
    const [code, setCode] = useState(() => normalizeShareCode(searchParams.get('code') ?? ''));
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();

    // Enlace antiguo «/codigo?code=ABC-1234»: si el código es válido se abre
    // el tablero directamente, sin pedir que se vuelva a teclear.
    useEffect(() => {
        const fromLink = normalizeShareCode(searchParams.get('code') ?? '');
        if (fromLink && isValidShareCode(fromLink)) {
            navigate(`/compartir/${fromLink}`, { replace: true });
        }
    }, [navigate, searchParams]);

    const handleAccessWithCode = useCallback(async (inputCode: string) => {
        const normalizedCode = normalizeShareCode(inputCode);

        if (!isValidShareCode(normalizedCode)) {
            setError('El código son tres letras y cuatro números, por ejemplo ABC-1234');
            logAppEvent({
                type: 'student_code_invalid',
                level: 'warning',
                message: 'Se intentó acceder con un código de alumno no válido.',
            });
            return;
        }

        setIsLoading(true);
        setError(null);
        logAppEvent({
            type: 'student_code_access_started',
            level: 'info',
            message: 'Se inició el acceso de alumnado con código compartido.',
            metadata: { code: normalizedCode },
        });

        // El nombre del alumnado no se pide ni se guarda: se identifica por
        // una clave aleatoria y el docente ve un apodo calculado de ella.
        localStorage.removeItem(STUDENT_ALIAS_KEY);

        // Save/update student progress
        const existingProgress = getStudentProgress(normalizedCode);
        if (!existingProgress) {
            saveStudentProgress({
                shareCode: normalizedCode,
                completedTasks: [],
                lastAccess: new Date().toISOString(),
            });
        } else {
            saveStudentProgress({
                ...existingProgress,
                lastAccess: new Date().toISOString(),
            });
        }

        // SharedBoardView will resolve the code locally or against the backend.
        setIsLoading(false);
        logAppEvent({
            type: 'student_code_access_success',
            level: 'info',
            message: 'El acceso del alumno continuó hacia el tablero compartido.',
            metadata: { code: normalizedCode },
        });
        navigate(`/compartir/${normalizedCode}`);
    }, [navigate]);

    const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        // Solo letras y números; el guión se coloca siempre tras las tres letras,
        // así da igual que el alumno lo teclee o no.
        const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
        const value = raw.length > 3 ? `${raw.slice(0, 3)}-${raw.slice(3)}` : raw;
        setCode(value);
        setError(null);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleAccessWithCode(code);
    };

    return (
        <div className="min-h-screen bg-lme-background flex flex-col">
            {/* Header minimal */}
            <header className="p-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-mint/20 flex items-center justify-center">
                        <Layout className="text-mint w-6 h-6" />
                    </div>
                    <h1 className="text-xl font-bold text-ink">Pasos</h1>
                </div>
            </header>

            {/* Main content */}
            <main className="flex-1 flex items-center justify-center p-6">
                <div className="w-full max-w-md">
                    {/* Card */}
                    <div className="glass-panel p-8 rounded-2xl">
                        <div className="text-center mb-8">
                            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-sky/10 flex items-center justify-center">
                                <KeyRound className="w-10 h-10 text-sky" />
                            </div>
                            <h2 className="text-2xl font-bold text-ink mb-2">
                                Accede a tu Tablero
                            </h2>
                            <p className="text-sub">
                                Introduce el código que te ha proporcionado tu profesor/a
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-6">
                            {/* Code input */}
                            <div>
                                <label htmlFor="code" className="block text-sm font-medium text-sub mb-2">
                                    Código de Acceso
                                </label>
                                <input
                                    type="text"
                                    id="code"
                                    value={code}
                                    onChange={handleCodeChange}
                                    placeholder="ABC-1234"
                                    className="w-full px-4 py-4 text-center text-2xl font-mono font-bold tracking-widest
                                             bg-lme-surface border-2 border-lme-border rounded-xl
                                             focus:border-sky focus:outline-none focus:ring-2 focus:ring-sky/20
                                             text-ink placeholder:text-sub/50 uppercase"
                                    autoComplete="off"
                                    autoFocus
                                />
                            </div>

                            {/* Error message */}
                            {error && (
                                <div className="flex items-center gap-2 p-3 bg-lme-danger/10 border border-lme-danger/30 rounded-lg text-lme-danger text-sm">
                                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                    <span>{error}</span>
                                </div>
                            )}

                            {/* Submit button */}
                            <button
                                type="submit"
                                disabled={code.length < 8 || isLoading}
                                className="w-full py-4 px-6 rounded-xl font-bold text-lg
                                         bg-gradient-to-r from-sky to-mint text-bg0
                                         hover:opacity-90 transition-all
                                         disabled:opacity-50 disabled:cursor-not-allowed
                                         flex items-center justify-center gap-3"
                            >
                                {isLoading ? (
                                    <>
                                        <div className="w-5 h-5 border-2 border-bg0/30 border-t-bg0 rounded-full animate-spin" />
                                        Buscando...
                                    </>
                                ) : (
                                    <>
                                        Acceder
                                        <ArrowRight className="w-5 h-5" />
                                    </>
                                )}
                            </button>
                        </form>

                        {/* Helper text */}
                        <div className="mt-6 pt-6 border-t border-lme-border">
                            <div className="flex items-start gap-3 text-sm text-sub">
                                <Sparkles className="w-4 h-4 mt-0.5 text-mint flex-shrink-0" />
                                <p>
                                    El código te permite abrir el tablero de tu clase y marcar tu progreso.
                                    No hace falta cuenta ni nombre.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Back to main link */}
                    <div className="text-center mt-6">
                        <a
                            href="/"
                            className="text-sub hover:text-ink text-sm underline transition-colors"
                        >
                            ¿Eres profesor/a? Accede a la app completa
                        </a>
                    </div>
                </div>
            </main>
        </div>
    );
}
