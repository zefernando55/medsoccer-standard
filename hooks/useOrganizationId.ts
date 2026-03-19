'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

/**
 * Client-side hook to get the current user's organization ID
 */
// Global Cache for speed
let cachedOrgId: string | null = null;
let fetchPromise: Promise<string | null> | null = null;

export function useOrganizationId() {
    const [organizationId, setOrganizationId] = useState<string | null>(cachedOrgId)
    const [loading, setLoading] = useState(!cachedOrgId)
    const supabase = createClient()

    useEffect(() => {
        if (cachedOrgId) {
            setLoading(false)
            return
        }

        async function fetchOrganizationId() {
            if (fetchPromise) {
                const result = await fetchPromise;
                setOrganizationId(result);
                setLoading(false);
                return;
            }

            try {
                fetchPromise = (async () => {
                    const { data: { user } } = await supabase.auth.getUser()
                    if (!user) return null

                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('current_organization_id')
                        .eq('id', user.id)
                        .single()

                    let orgId = profile?.current_organization_id || null

                    if (!orgId) {
                        const { data: memberships } = await supabase
                            .from('organization_members')
                            .select('organization_id')
                            .eq('user_id', user.id)
                            .limit(1)

                        if (memberships && memberships.length > 0) {
                            orgId = memberships[0].organization_id
                        }
                    }
                    cachedOrgId = orgId;
                    return orgId;
                })()

                const result = await fetchPromise;
                setOrganizationId(result);
            } catch (error) {
                console.error('Error fetching organization ID:', error)
                setOrganizationId(null)
            } finally {
                setLoading(false)
                fetchPromise = null;
            }
        }

        fetchOrganizationId()
    }, [supabase])

    return { organizationId, loading }
}
