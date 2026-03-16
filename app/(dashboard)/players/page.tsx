import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PlayersPageClient from '@/components/PlayersPageClient'

export default async function PlayersPage({ searchParams }: { searchParams: Promise<{ teamId?: string }> }) {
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

    // Fallback for Super Admin
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com')) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').limit(1).single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No hay organización vinculada a este perfil.</div>
    }

    // Get players based on role and organization
    let playersQuery = supabase
        .from('players')
        .select(`
            *,
            player_teams!left(team_id)
        `)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    // Filter by team if specified
    if (teamId) {
        // When filtering by teamId, we use a post-filtering approach or a more complex query
        // but for now, we can use the inner join approach ONLY when teamId is present
        playersQuery = supabase
            .from('players')
            .select('*, player_teams!inner(team_id)')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .eq('player_teams.team_id', teamId)
    }

    // If user is a player, only show their own profile
    if (profile?.role === 'jugador') {
        playersQuery = playersQuery.eq('user_id', user.id)
    }

    const { data: players } = await playersQuery.order('name')

    // Fetch alerts filtered by organization
    let incidentsQuery = supabase
        .from('incidents')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('active', true)

    if (teamId) {
        incidentsQuery = incidentsQuery.eq('team_id', teamId)
    }

    const { data: incidents } = await incidentsQuery

    // Fetch active injuries filtered by organization
    let injuriesQuery = supabase
        .from('injuries')
        .select('id, player_id, competitive_discharge_date')
        .eq('organization_id', organizationId)
        .is('actual_recovery_date', null)
        .is('deleted_at', null)

    if (teamId) {
        injuriesQuery = injuriesQuery.eq('team_id', teamId)
    }

    const { data: activeInjuries } = await injuriesQuery

    // Fetch wellness for today (fetch last 2 days to account for timezone shifts)
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayStr = yesterday.toLocaleDateString('en-CA')

    let wellnessQuery = supabase
        .from('wellness_logs')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('log_date', yesterdayStr)

    if (teamId) {
        wellnessQuery = wellnessQuery.eq('team_id', teamId)
    }

    const { data: wellness } = await wellnessQuery

    return (
        <PlayersPageClient
            initialPlayers={players || []}
            incidents={incidents || []}
            activeInjuries={activeInjuries || []}
            wellness={wellness || []}
        />
    )
}
