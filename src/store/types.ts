/*
 * Modelo de dominio de Pasos: usuarios, tableros, tareas, plantillas
 * y preferencias de paneles del workspace.
 */

export type UserRole = 'teacher' | 'student';
export type VisualMode = 'eink' | 'edumind';
export type AccessMode = 'express' | 'identified' | 'pro';
export type BoardContextType = 'personal' | 'organization' | 'team';
export type PedagogicalStatus = 'not_started' | 'in_progress' | 'needs_help' | 'ready_for_review' | 'validated';
export interface User {
    id: string;
    username: string;
    role: UserRole;
    mode?: AccessMode;
    email?: string;
    workspaceCode?: string;
}

export interface Attachment {
    id: string;
    kind: 'link' | 'image' | 'video' | 'file';
    url: string;
    title?: string;
}

export interface Pictogram {
    id: number;
    url: string;
    title: string;
}

export interface Task {
    id: string;
    columnId: string;
    title: string;
    description?: string;
    labels: string[];
    color?: string;
    icon?: string; // Icono principal
    taskType?: 'task' | 'learning_step' | 'evidence' | 'agreement' | 'document' | 'resource' | 'incident' | 'milestone';
    pictograms?: Pictogram[]; // Secuencia
    attachments?: Attachment[];
    durationSeconds?: number;
    objective?: string;
    supportText?: string;
    expectedEvidence?: string;
    nextStep?: string;
    pedagogicalStatus?: PedagogicalStatus;
    startDate?: string;
    dueDate?: string;
    dependencyTaskIds?: string[];
    ownerLabel?: string;
    effortPoints?: number;
    createdAt: number;
}

export interface Column {
    id: string;
    title: string;
    order: number;
}

/** Ficha del tablero: lo que permite agruparlo por asignatura y ordenarlo por fecha. */
export interface BoardMeta {
    /** Asignatura o área («Lengua», «Educación Física»). */
    subject?: string;
    /** Curso o grupo («3.º A»). */
    group?: string;
    /** Fecha prevista de la sesión, ISO «2026-10-06». */
    scheduledFor?: string;
    /** Hora prevista «HH:MM»: sitúa el tablero en su franja del horario ese día. */
    scheduledTime?: string;
    /** Unidad didáctica o situación de aprendizaje. */
    unit?: string;
}

/** Área del hub de aula: una asignatura con color propio y posición fija. */
export interface HubArea {
    id: string;
    /** Nombre tal cual lo escribió el docente; enlaza con `BoardMeta.subject`. */
    name: string;
    /** Color en hexadecimal «#rrggbb». */
    color: string;
    order: number;
}

/** Franja horaria del horario semanal («09:00»–«09:50»). */
export interface HubPeriod {
    id: string;
    start: string;
    end: string;
}

/** Qué hay en una celda del horario: área y, opcionalmente, el tablero que se abre. */
export interface HubSlot {
    areaId?: string;
    boardId?: string;
}

/** Configuración del hub de un docente. Las celdas van indexadas por «periodId:día» (1 = lunes). */
export interface HubConfig {
    areas: HubArea[];
    periods: HubPeriod[];
    slots: Record<string, HubSlot>;
    /** Último cambio hecho por el docente (ms desde la época). Falta si nunca ha tocado el hub. */
    updatedAt?: number;
}

export interface Board {
    id: string;
    title: string;
    ownerId: string; // ID del usuario creador (docente)
    organizationId?: string;
    teamId?: string;
    contextType?: BoardContextType;
    boardType?: string;
    remoteRole?: 'owner' | 'editor' | 'viewer';
    assignedTo?: string[]; // IDs de usuario (alumnado/equipos)
    columns: Column[];
    tasks: Task[];
    meta?: BoardMeta;
    createdAt: number;
}

export type BoardTemplateCategory = 'routine' | 'classroom' | 'therapy' | 'custom';

export interface BoardTemplate {
    id: string;
    title: string;
    description?: string;
    category: BoardTemplateCategory;
    columns: Column[];
    tasks: Task[];
    createdAt: number;
    updatedAt: number;
    sourceBoardId?: string;
}

export interface DeletedTaskEntry {
    task: Task;
    boardId: string;
    deletedAt: number;
}

export type ProSyncState = 'idle' | 'syncing' | 'error';

