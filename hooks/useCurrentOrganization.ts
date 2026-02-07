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

                // Get current organization ID from profile
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('current_organization_id')
                    .eq('id', user.id)
                    .single()

                if (!profile?.current_organization_id) {
                    setOrganization(null)
                    setLoading(false)
                    return
                }

                // Get organization details
                const { data: org } = await supabase
                    .from('organizations')
                    .select('*')
                    .eq('id', profile.current_organization_id)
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
