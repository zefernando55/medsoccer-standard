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

                setOrganizationId(profile?.current_organization_id || null)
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
