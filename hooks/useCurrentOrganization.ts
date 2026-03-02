'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export interface Organization {
    id: string
    name: string
    logo_url: string | null
    slug: string
    settings: any
    primary_color: string | null
    plan: 'basico' | 'avanzado' | 'profesional'
    plan_expires_at: string | null
    plan_max_players: number
    plan_max_staff: number
    plan_max_teams: number
}

/**
 * Client-side hook to get the current user's organization data
 */
export function useCurrentOrganization() {
    const [organization, setOrganization] = useState<Organization | null>(null)
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    useEffect(() => {
        async function fetchOrganization() {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) {
                    setOrganization(null)
                    setLoading(false)
                    return
                }

                // Get current organization ID and role from profile
                let { data: profile } = await supabase
                    .from('profiles')
                    .select('current_organization_id, role')
                    .eq('id', user.id)
                    .single()

                let orgId = profile?.current_organization_id

                // SUPER ADMIN FALLBACK: If no org selected, pick the first one
                if (!orgId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com')) {
                    const { data: firstOrg } = await supabase
                        .from('organizations')
                        .select('id')
                        .order('created_at', { ascending: true }) // Stable order
                        .limit(1)
                        .single()

                    if (firstOrg) orgId = firstOrg.id
                }

                if (!orgId) {
                    setOrganization(null)
                    setLoading(false)
                    return
                }

                // Get organization details
                const { data: org } = await supabase
                    .from('organizations')
                    .select('*')
                    .eq('id', orgId)
                    .single()

                setOrganization(org || null)
            } catch (error) {
                console.error('Error fetching organization:', error)
                setOrganization(null)
            } finally {
                setLoading(false)
            }
        }

        fetchOrganization()
    }, [supabase])

    return {
        organization,
        organizationId: organization?.id || null,
        loading
    }
}
