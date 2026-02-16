import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import VALDHub from '@/components/VALDHub'

export const dynamic = 'force-dynamic'

export default async function VALDHubPage() {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    // Get user profile and organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    const organizationId = profile?.current_organization_id
    if (!organizationId) redirect('/assessments')

    // Fetch all VALD tests for this organization
    const { data: valdTests } = await supabase
        .from('vald_tests')
        .select('*')
        .eq('organization_id', organizationId)
        .order('test_date', { ascending: false })

    // Fetch players for names
    const { data: players } = await supabase
        .from('players')
        .select('id, name, photo_url, number')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    return (
        <VALDHub
            valdTests={valdTests || []}
            players={players || []}
            organizationId={organizationId}
        />
    )
}
