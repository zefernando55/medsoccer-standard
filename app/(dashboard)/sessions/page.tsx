import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import SessionsPageClient from '@/components/SessionsPageClient'

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ teamId?: string }> }) {
    const { teamId } = await searchParams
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

    // Get sessions filtered by organization and team
    let sessionsQuery = supabase
        .from('sessions')
        .select(`
            *,
            player:players(id, name, number, photo_url),
            injury:injuries(id, diagnosis)
        `)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        sessionsQuery = sessionsQuery.eq('team_id', teamId)
    }

    const { data: sessions } = await sessionsQuery
        .order('session_date', { ascending: false })
        .order('session_time', { ascending: false })
        .limit(200)

    // Get Active Players filtered by organization and team
    let playersQuery = supabase
        .from('players')
        .select('*, player_teams!left(team_id)')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        playersQuery = supabase
            .from('players')
            .select('*, player_teams!inner(team_id)')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .eq('player_teams.team_id', teamId)
    }

    const { data: players } = await playersQuery.order('name')

    // Get Active Injuries filtered by organization and team
    let injuriesQuery = supabase
        .from('injuries')
        .select('id, diagnosis, player_id, injury_date')
        .eq('organization_id', organizationId)
        .is('actual_recovery_date', null)

    if (teamId) {
        injuriesQuery = injuriesQuery.eq('team_id', teamId)
    }

    const { data: activeInjuries } = await injuriesQuery.order('injury_date', { ascending: false })

    // Get Exercises filtered by organization
    const { data: exercises } = await supabase
        .from('exercises')
        .select('*')
        .eq('organization_id', organizationId)
        .order('name')

    // Get Staff filtered by organization
    const { data: staff } = await supabase
        .from('staff')
        .select('id, first_name, last_name, role')
        .eq('organization_id', organizationId)
        .eq('active', true)
        .order('first_name')

    // Get today's wellness logs filtered by team
    const today = new Date().toLocaleDateString('en-CA')
    let wellnessQuery = supabase
        .from('wellness_logs')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('log_date', today)

    if (teamId) {
        wellnessQuery = wellnessQuery.eq('team_id', teamId)
    }

    const { data: wellness } = await wellnessQuery

    return (
        <SessionsPageClient
            sessions={sessions || []}
            players={players || []}
            activeInjuries={activeInjuries || []}
            canManage={canManage}
            exercises={exercises || []}
            staff={staff || []}
            wellness={wellness || []}
        />
    )
}
