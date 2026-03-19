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

// --- Global Cache for Speed ---
let cachedOrg: Organization | null = null;
let isFetchingOrg = false;
let fetchPromise: Promise<Organization | null> | null = null;

export function useCurrentOrganization() {
    const [organization, setOrganization] = useState<Organization | null>(cachedOrg)
    const [loading, setLoading] = useState(!cachedOrg)
    const supabase = createClient()

    useEffect(() => {
        if (cachedOrg) {
            setLoading(false)
            return
        }

        async function fetchOrganization() {
            if (fetchPromise) {
                const result = await fetchPromise;
                setOrganization(result);
                setLoading(false);
                return;
            }

            try {
                fetchPromise = (async () => {
                    const { data: { user } } = await supabase.auth.getUser()
                    if (!user) return null

                    let { data: profile } = await supabase
                        .from('profiles')
                        .select('current_organization_id, role')
                        .eq('id', user.id)
                        .single()

                    let orgId = profile?.current_organization_id

                    if (!orgId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com')) {
                        const { data: firstOrg } = await supabase
                            .from('organizations')
                            .select('id')
                            .order('created_at', { ascending: true })
                            .limit(1)
                            .single()

                        if (firstOrg) orgId = firstOrg.id
                    }

                    if (!orgId) return null

                    const { data: org } = await supabase
                        .from('organizations')
                        .select('*')
                        .eq('id', orgId)
                        .single()

                    cachedOrg = org || null;
                    return cachedOrg;
                })()

                const result = await fetchPromise;
                setOrganization(result);
            } catch (error) {
                console.error('Error fetching organization:', error)
                setOrganization(null)
            } finally {
                setLoading(false)
                fetchPromise = null;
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
