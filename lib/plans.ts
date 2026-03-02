// =====================================================
// SUBSCRIPTION PLANS — MedSoccer Pro
// =====================================================

export type PlanName = 'basico' | 'avanzado' | 'profesional'

export interface PlanLimits {
    maxPlayers: number
    maxStaff: number
    maxTeams: number
}

export const PLAN_LIMITS: Record<PlanName, PlanLimits> = {
    basico: { maxPlayers: 25, maxStaff: 2, maxTeams: 1 },
    avanzado: { maxPlayers: 50, maxStaff: 6, maxTeams: 2 },
    profesional: { maxPlayers: 150, maxStaff: 25, maxTeams: 6 },
}

export const PLAN_PRICES: Record<PlanName, number> = {
    basico: 89,
    avanzado: 150,
    profesional: 400,
}

// ─── Feature Flags ────────────────────────────────────────────────────────────

export type PlanFeature =
    | 'external_load'       // Carga externa (tab visible)
    | 'external_load_api'   // Integración API para carga externa
    | 'wellness_csv'        // Importar wellness/RPE via CSV
    | 'wellness_full'       // Entrada manual de wellness (sin restricción)
    | 'medical_analytics'   // Analytics médicas (tab en dashboard médico)
    | 'cpk'                 // CPK médico (tab en dashboard médico)
    | 'assessments_manual'  // Valoraciones manuales (fuerza, movilidad, etc.)
    | 'assessments_vald'    // Integración VALD completa
    | 'nutrition'           // Módulo de nutrición completo
    | 'integrations'        // Configuración de integraciones API (en Settings)
    | 'mobile_app'          // App móvil para jugadores
    | 'team_selector'       // Selector de equipo en sidebar
    | 'multi_team'          // Gestión multi-equipo
    | 'notifications'       // Notificaciones/Alertas activas

export const PLAN_FEATURES: Record<PlanName, PlanFeature[]> = {
    basico: [
        'wellness_csv',
    ],
    avanzado: [
        'external_load',
        'wellness_csv',
        'wellness_full',
        'medical_analytics',
        'cpk',
        'assessments_manual',
        'team_selector',
        'multi_team',
        'notifications',
    ],
    profesional: [
        'external_load',
        'external_load_api',
        'wellness_csv',
        'wellness_full',
        'medical_analytics',
        'cpk',
        'assessments_manual',
        'assessments_vald',
        'nutrition',
        'integrations',
        'mobile_app',
        'team_selector',
        'multi_team',
        'notifications',
    ],
}

// ─── Helper ───────────────────────────────────────────────────────────────────

/**
 * Check if a plan includes a given feature.
 * Superadmin always returns true (handled by the hook).
 */
export function planHasFeature(plan: PlanName, feature: PlanFeature): boolean {
    return PLAN_FEATURES[plan]?.includes(feature) ?? false
}

/** Human-readable plan names */
export const PLAN_DISPLAY_NAMES: Record<PlanName, string> = {
    basico: 'Básico',
    avanzado: 'Avanzado',
    profesional: 'Profesional',
}

/** Which plan is required for a given feature */
export const FEATURE_REQUIRED_PLAN: Partial<Record<PlanFeature, PlanName>> = {
    external_load: 'avanzado',
    external_load_api: 'profesional',
    wellness_full: 'avanzado',
    medical_analytics: 'avanzado',
    cpk: 'avanzado',
    assessments_vald: 'profesional',
    nutrition: 'profesional',
    integrations: 'profesional',
    mobile_app: 'profesional',
    team_selector: 'avanzado',
    multi_team: 'avanzado',
    notifications: 'avanzado',
}
