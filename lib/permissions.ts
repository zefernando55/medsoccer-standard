/**
 * Sistema de Permisos Basado en Roles (RBAC)
 * Define qué acciones puede realizar cada rol sobre cada recurso
 */

export type Role = 'superadmin' | 'admin' | 'owner' | 'medico' | 'fisio' | 'readaptador' | 'jugador' | 'nutricionista' | 'preparador' | 'staff' | 'analista'

export type Resource =
    | 'players'
    | 'injuries'
    | 'treatments'
    | 'sessions_readaptation'
    | 'sessions_prevention'
    | 'exercises'
    | 'assessments'
    | 'load'
    | 'calendar'
    | 'dashboard'
    | 'settings'
    | 'own_profile'      // Perfil propio del jugador
    | 'own_wellness'     // Wellness propio
    | 'own_incidents'    // Incidencias propias
    | 'own_activities'   // Actividades/sesiones propias
    | 'medical_consultations'
    | 'nutrition'

export type Action = 'create' | 'read' | 'update' | 'delete'

type PermissionMatrix = Record<Role, Record<Resource, Action[]>>

/**
 * Matriz de Permisos
 * Define qué acciones puede realizar cada rol sobre cada recurso
 */
export const PERMISSIONS: PermissionMatrix = {
    superadmin: {
        players: ['create', 'read', 'update', 'delete'],
        injuries: ['create', 'read', 'update', 'delete'],
        treatments: ['create', 'read', 'update', 'delete'],
        sessions_readaptation: ['create', 'read', 'update', 'delete'],
        sessions_prevention: ['create', 'read', 'update', 'delete'],
        exercises: ['create', 'read', 'update', 'delete'],
        assessments: ['create', 'read', 'update', 'delete'],
        load: ['create', 'read', 'update', 'delete'],
        calendar: ['create', 'read', 'update', 'delete'],
        dashboard: ['read'],
        settings: ['create', 'read', 'update', 'delete'],
        own_profile: ['create', 'read', 'update', 'delete'],
        own_wellness: ['create', 'read', 'update', 'delete'],
        own_incidents: ['create', 'read', 'update', 'delete'],
        own_activities: ['read'],
        medical_consultations: ['create', 'read', 'update', 'delete'],
        nutrition: ['create', 'read', 'update', 'delete'],
    },

    admin: {
        players: ['create', 'read', 'update', 'delete'],
        injuries: ['create', 'read', 'update', 'delete'],
        treatments: ['create', 'read', 'update', 'delete'],
        sessions_readaptation: ['create', 'read', 'update', 'delete'],
        sessions_prevention: ['create', 'read', 'update', 'delete'],
        exercises: ['create', 'read', 'update', 'delete'],
        assessments: ['create', 'read', 'update', 'delete'],
        load: ['create', 'read', 'update', 'delete'],
        calendar: ['create', 'read', 'update', 'delete'],
        dashboard: ['read'],
        settings: ['create', 'read', 'update', 'delete'],
        own_profile: ['create', 'read', 'update', 'delete'],
        own_wellness: ['create', 'read', 'update', 'delete'],
        own_incidents: ['create', 'read', 'update', 'delete'],
        own_activities: ['read'],
        medical_consultations: ['read'], // Admins can see but maybe not create? User said ONLY doctor. 
        nutrition: ['create', 'read', 'update', 'delete'],
    },

    owner: {
        players: ['create', 'read', 'update', 'delete'],
        injuries: ['create', 'read', 'update', 'delete'],
        treatments: ['create', 'read', 'update', 'delete'],
        sessions_readaptation: ['create', 'read', 'update', 'delete'],
        sessions_prevention: ['create', 'read', 'update', 'delete'],
        exercises: ['create', 'read', 'update', 'delete'],
        assessments: ['create', 'read', 'update', 'delete'],
        load: ['create', 'read', 'update', 'delete'],
        calendar: ['create', 'read', 'update', 'delete'],
        dashboard: ['read'],
        settings: ['create', 'read', 'update', 'delete'],
        own_profile: ['create', 'read', 'update', 'delete'],
        own_wellness: ['create', 'read', 'update', 'delete'],
        own_incidents: ['create', 'read', 'update', 'delete'],
        own_activities: ['read'],
        medical_consultations: ['read'], // Owners can see but maybe not create?
        nutrition: ['create', 'read', 'update', 'delete'],
    },

    medico: {
        players: ['create', 'read', 'update', 'delete'],
        injuries: ['create', 'read', 'update', 'delete'],
        treatments: ['read'],
        sessions_readaptation: ['read'],
        sessions_prevention: ['read'],
        exercises: ['read'],
        assessments: ['read'],
        load: ['read'],
        calendar: ['read'],
        dashboard: ['read'],
        settings: [],
        own_profile: ['read', 'update'],
        own_wellness: ['read'],
        own_incidents: ['read'],
        own_activities: ['read'],
        medical_consultations: ['create', 'read', 'update', 'delete'],
        nutrition: ['create', 'read', 'update', 'delete'],
    },

    fisio: {
        players: ['read'],
        injuries: ['read'],
        treatments: ['create', 'read', 'update', 'delete'],
        sessions_readaptation: ['create', 'read', 'update', 'delete'],
        sessions_prevention: ['read'],
        exercises: ['create', 'read', 'update', 'delete'],
        assessments: ['create', 'read', 'update', 'delete'],
        load: ['read'],
        calendar: ['create', 'read', 'update', 'delete'],
        dashboard: ['read'],
        settings: [],
        own_profile: ['read', 'update'],
        own_wellness: ['read'],
        own_incidents: ['read'],
        own_activities: ['read'],
        medical_consultations: [],
        nutrition: ['read'],
    },

    readaptador: {
        players: ['read'],
        injuries: ['read'],
        treatments: ['read'],
        sessions_readaptation: ['create', 'read', 'update', 'delete'],
        sessions_prevention: ['create', 'read', 'update', 'delete'],
        exercises: ['create', 'read', 'update', 'delete'],
        assessments: ['create', 'read', 'update', 'delete'],
        load: ['create', 'read', 'update', 'delete'],
        calendar: ['create', 'read', 'update', 'delete'],
        dashboard: ['read'],
        settings: [],
        own_profile: ['read', 'update'],
        own_wellness: ['read'],
        own_incidents: ['read'],
        own_activities: ['read'],
        medical_consultations: [],
        nutrition: ['read'],
    },

    nutricionista: {
        players: ['read'],
        injuries: ['read'],
        treatments: ['read'],
        sessions_readaptation: ['read'],
        sessions_prevention: ['read'],
        exercises: ['read'],
        assessments: ['read'],
        load: ['read'],
        calendar: ['read'],
        dashboard: ['read'],
        settings: [],
        own_profile: ['read', 'update'],
        own_wellness: ['read'],
        own_incidents: ['read'],
        own_activities: ['read'],
        medical_consultations: [],
        nutrition: ['create', 'read', 'update', 'delete'],
    },

    jugador: {
        // Sin acceso a secciones del staff
        players: [],
        injuries: [],
        treatments: [],
        sessions_readaptation: [],
        sessions_prevention: [],
        exercises: [],
        assessments: [],
        load: [],
        calendar: [],
        dashboard: [],
        settings: [],
        // Solo acceso a sus propios datos
        own_profile: ['create', 'read', 'update'],
        own_wellness: ['create', 'read', 'update'],
        own_incidents: ['create', 'read', 'update'],
        own_activities: ['read'],
        medical_consultations: [],
        nutrition: ['read'],
    },

    preparador: {
        players: ['read'],
        injuries: ['read'],
        treatments: ['read'],
        sessions_readaptation: ['create', 'read', 'update', 'delete'],
        sessions_prevention: ['create', 'read', 'update', 'delete'],
        exercises: ['read'],
        assessments: ['read'],
        load: ['create', 'read', 'update', 'delete'],
        calendar: ['read'],
        dashboard: ['read'],
        settings: [],
        own_profile: ['read', 'update'],
        own_wellness: ['read'],
        own_incidents: ['read'],
        own_activities: ['read'],
        medical_consultations: [],
        nutrition: ['read'],
    },

    staff: {
        players: ['read'],
        injuries: ['read'],
        treatments: ['read'],
        sessions_readaptation: ['read'],
        sessions_prevention: ['read'],
        exercises: ['read'],
        assessments: ['read'],
        load: ['read'],
        calendar: ['read'],
        dashboard: ['read'],
        settings: [],
        own_profile: ['read', 'update'],
        own_wellness: ['read'],
        own_incidents: ['read'],
        own_activities: ['read'],
        medical_consultations: [],
        nutrition: ['read'],
    },

    analista: {
        players: ['read'],
        injuries: ['read'],
        treatments: ['read'],
        sessions_readaptation: ['read'],
        sessions_prevention: ['read'],
        exercises: ['read'],
        assessments: ['read'],
        load: ['read'],
        calendar: ['read'],
        dashboard: ['read'],
        settings: [],
        own_profile: ['read', 'update'],
        own_wellness: ['read'],
        own_incidents: ['read'],
        own_activities: ['read'],
        medical_consultations: [],
        nutrition: ['read'],
    },
}

/**
 * Verifica si un rol tiene permiso para realizar una acción sobre un recurso
 */
export function hasPermission(
    role: Role | null | undefined,
    resource: Resource,
    action: Action
): boolean {
    if (!role) return false

    // SUPERADMIN BYPASS: Always allow everything
    if (role === 'superadmin' || role === 'owner') return true

    const permissions = PERMISSIONS[role]?.[resource] || []
    return permissions.includes(action)
}

/**
 * Verifica si un rol puede crear un recurso
 */
export function canCreate(role: Role | null | undefined, resource: Resource): boolean {
    return hasPermission(role, resource, 'create')
}

/**
 * Verifica si un rol puede leer un recurso
 */
export function canRead(role: Role | null | undefined, resource: Resource): boolean {
    return hasPermission(role, resource, 'read')
}

/**
 * Verifica si un rol puede actualizar un recurso
 */
export function canUpdate(role: Role | null | undefined, resource: Resource): boolean {
    return hasPermission(role, resource, 'update')
}

/**
 * Verifica si un rol puede eliminar un recurso
 */
export function canDelete(role: Role | null | undefined, resource: Resource): boolean {
    return hasPermission(role, resource, 'delete')
}

/**
 * Verifica si un rol puede editar (actualizar o eliminar) un recurso
 */
export function canEdit(role: Role | null | undefined, resource: Resource): boolean {
    return canUpdate(role, resource) || canDelete(role, resource)
}

/**
 * Obtiene todas las acciones permitidas para un rol sobre un recurso
 */
export function getPermissions(role: Role | null | undefined, resource: Resource): Action[] {
    if (!role) return []
    return PERMISSIONS[role]?.[resource] || []
}
