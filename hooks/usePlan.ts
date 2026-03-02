'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
    type PlanName,
    type PlanFeature,
    type PlanLimits,
    PLAN_LIMITS,
    planHasFeature,
} from '@/lib/plans'
import { useCurrentOrganization } from './useCurrentOrganization'
import { usePermissions } from './usePermissions'

interface PlanUsage {
    players: number
    staff: number
}

interface UsePlanReturn {
    plan: PlanName
    limits: PlanLimits
    usage: PlanUsage
    loading: boolean
    /**
     * Returns true if the org plan includes the feature.
     * Use this to show/hide lock indicators in the UI.
     * Does NOT bypass for superadmin — always follows the org plan.
     */
    hasFeature: (feature: PlanFeature) => boolean
    /**
     * Returns true if the current user CAN ACCESS the feature.
     * Superadmin bypasses plan restrictions (can access, but still
     * sees the lock indicator via hasFeature).
     */
    canAccess: (feature: PlanFeature) => boolean
    /** Returns true if the org is at its player/staff limit */
    isAtLimit: (type: 'players' | 'staff') => boolean
}

export function usePlan(): UsePlanReturn {
    const { organization, loading: orgLoading } = useCurrentOrganization()
    const { isSuperAdmin } = usePermissions()
    const supabase = createClient()

    const [usage, setUsage] = useState<PlanUsage>({ players: 0, staff: 0 })
    const [usageLoading, setUsageLoading] = useState(true)

    const plan: PlanName = (organization?.plan as PlanName) ?? 'basico'
    const limits: PlanLimits = organization
        ? {
            maxPlayers: organization.plan_max_players ?? PLAN_LIMITS[plan].maxPlayers,
            maxStaff: organization.plan_max_staff ?? PLAN_LIMITS[plan].maxStaff,
            maxTeams: organization.plan_max_teams ?? PLAN_LIMITS[plan].maxTeams,
        }
        : PLAN_LIMITS[plan]

    useEffect(() => {
        if (!organization?.id) {
            setUsageLoading(false)
            return
        }
        async function fetchUsage() {
            setUsageLoading(true)
            try {
                const { data, error } = await supabase.rpc('get_org_usage', {
                    p_org_id: organization!.id
                })
                if (!error && data) {
                    setUsage({ players: data.players ?? 0, staff: data.staff ?? 0 })
                }
            } catch (e) {
                console.error('[usePlan] Error fetching org usage:', e)
            } finally {
                setUsageLoading(false)
            }
        }
        fetchUsage()
    }, [organization?.id])

    // Always follows the org plan — no bypass. Use to show 🔒 lock indicators.
    const hasFeature = (feature: PlanFeature): boolean =>
        planHasFeature(plan, feature)

    // Superadmin can access any feature regardless of plan.
    // Use this to decide whether to BLOCK navigation/clicks.
    const canAccess = (feature: PlanFeature): boolean => {
        if (isSuperAdmin) return true
        return planHasFeature(plan, feature)
    }

    const isAtLimit = (type: 'players' | 'staff'): boolean => {
        // Superadmin is never blocked by limits
        if (isSuperAdmin) return false
        if (type === 'players') return usage.players >= limits.maxPlayers
        if (type === 'staff') return usage.staff >= limits.maxStaff
        return false
    }

    return {
        plan,
        limits,
        usage,
        loading: orgLoading || usageLoading,
        hasFeature,
        canAccess,
        isAtLimit,
    }
}
