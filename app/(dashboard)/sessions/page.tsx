import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import SessionsPageClient from '@/components/SessionsPageClient'

export default async function SessionsPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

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

    // Superadmin fallback
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com')) {
        const { data: firstOrg } = await supabase
            .from('organizations')
            .select('id')
            .limit(1)
            .single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No se ha seleccionado ninguna organización.</div>
    }

    const canManage = ['admin', 'owner', 'preparador', 'fisio', 'readaptador'].includes(profile?.role || '')

    // Get sessions filtered by organization
    const { data: sessions } = await supabase
        .from('sessions')
        .select(`
            *,
            player:players(id, name, number, photo_url),
            injury:injuries(id, diagnosis)
        `)
        .eq('organization_id', organizationId)
        .order('session_date', { ascending: false })
        .limit(50)

    // Get Active Players filtered by organization
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('name')

    // Get Active Injuries filtered by organization
    const { data: activeInjuries } = await supabase
        .from('injuries')
        .select('id, diagnosis, player_id, injury_date')
        .eq('organization_id', organizationId)
        .is('actual_recovery_date', null)
        .order('injury_date', { ascending: false })

    // Get Exercises filtered by organization
    const { data: exercises } = await supabase
        .from('exercises')
        .select('*')
        .eq('organization_id', organizationId)
        .order('name')

    return (
        <SessionsPageClient
            sessions={sessions || []}
            players={players || []}
            activeInjuries={activeInjuries || []}
            canManage={canManage}
            exercises={exercises || []}
        />
    )
}
