'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

/**
 * Client-side hook to get the current user's organization ID
 */
export function useOrganizationId() {
    const [organizationId, setOrganizationId] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    useEffect(() => {
        async function fetchOrganizationId() {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) {
                    setOrganizationId(null)
                    setLoading(false)
                    return
                }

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

                setOrganizationId(orgId)
            } catch (error) {
                console.error('Error fetching organization ID:', error)
                setOrganizationId(null)
            } finally {
                setLoading(false)
            }
        }

        fetchOrganizationId()
    }, [supabase])

    return { organizationId, loading }
}
