import { Building2, GraduationCap, Layers, MessageSquare, Mic2, Zap } from 'lucide-react';

export interface SidebarPanelDef {
    key: string;
    label: string;
    help: string;
    icon: React.ReactNode;
    available: boolean;
}

/* ── Definiciones de paneles por workspace ─────────────────────────── */

export const CLASSROOM_SIDEBAR_PANELS: Omit<SidebarPanelDef, 'available'>[] = [
    {
        key: 'quick_create',
        label: 'Entrada rápida',
        help: 'Añade tareas al Kanban sin abrir modales. Ideal para dictar durante la clase.',
        icon: <Zap className="w-4 h-4" />,
    },
    {
        key: 'teacher',
        label: 'Panel docente',
        help: 'Resumen del tablero, seguimiento de cada alumno y actividad reciente.',
        icon: <GraduationCap className="w-4 h-4" />,
    },
];

export const ORG_SIDEBAR_PANELS: Omit<SidebarPanelDef, 'available'>[] = [
    {
        key: 'workspace_context',
        label: 'Organización y equipo',
        help: 'Selecciona la organización activa, cambia de equipo y crea tableros en el contexto correcto.',
        icon: <Building2 className="w-4 h-4" />,
    },
    {
        key: 'team_coordination',
        label: 'Coordinación semanal',
        help: 'Resumen de bloqueos, vencimientos próximos y tareas en riesgo del equipo.',
        icon: <Layers className="w-4 h-4" />,
    },
    {
        key: 'team_meeting',
        label: 'Modo reunión',
        help: 'Prepara la reunión del equipo, proyecta los acuerdos en pantalla y genera un acta trazable.',
        icon: <Mic2 className="w-4 h-4" />,
    },
    {
        key: 'team_activity',
        label: 'Actividad y acuerdos',
        help: 'Conversación del equipo, acuerdos pendientes e incidencias abiertas del tablero.',
        icon: <MessageSquare className="w-4 h-4" />,
    },
];
