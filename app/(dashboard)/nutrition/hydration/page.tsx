export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import HydrationClient from './HydrationClient'

export default async function HydrationPage() {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        redirect('/login')
    }

    // Get user profile and organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    let organizationId = profile?.current_organization_id

    // Fallback for Super Admin
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com')) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').limit(1).single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No hay organización vinculada a este perfil.</div>
    }

    // Fetch hydration logs filtered by organization
    const { data: logs } = await supabase
        .from('hydration_logs')
        .select('*, player:players(name)')
        .eq('organization_id', organizationId)
        .order('date', { ascending: false })

    // Fetch players filtered by organization
    const { data: players } = await supabase
        .from('players')
        .select('id, name')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('name')

    return (
        <HydrationClient
            initialLogs={logs || []}
            players={players || []}
        />
    )
}
