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

    // Parallelized Data Fetching
    const [
        { data: players },
        { data: incidents },
        { data: activeInjuries },
        { data: wellness }
    ] = await Promise.all([
        // 1. Players
        (() => {
            if (teamId) {
                const q = supabase.from('players')
                    .select('*, player_teams!inner(team_id)')
                    .eq('organization_id', organizationId)
                    .is('deleted_at', null)
                    .eq('player_teams.team_id', teamId)
                if (profile?.role === 'jugador') return q.eq('user_id', user.id).order('name')
                return q.order('name')
            } else {
                const q = supabase.from('players')
                    .select('*, player_teams!left(team_id)')
                    .eq('organization_id', organizationId)
                    .is('deleted_at', null)
                if (profile?.role === 'jugador') return q.eq('user_id', user.id).order('name')
                return q.order('name')
            }
        })(),

        // 2. Incidents
        (() => {
            let query = supabase.from('incidents').select('*').eq('organization_id', organizationId).eq('active', true)
            if (teamId) query = query.eq('team_id', teamId)
            return query
        })(),

        // 3. Active Injuries
        (() => {
            let query = supabase.from('injuries').select('id, player_id, competitive_discharge_date').eq('organization_id', organizationId).is('actual_recovery_date', null).is('deleted_at', null)
            if (teamId) query = query.eq('team_id', teamId)
            return query
        })(),

        // 4. Wellness
        (() => {
            const yesterday = new Date()
            yesterday.setDate(yesterday.getDate() - 1)
            const yesterdayStr = yesterday.toLocaleDateString('en-CA')
            let query = supabase.from('wellness_logs').select('*').eq('organization_id', organizationId).gte('log_date', yesterdayStr)
            if (teamId) query = query.eq('team_id', teamId)
            return query
        })()
    ])

    return (
        <PlayersPageClient
            initialPlayers={players || []}
            incidents={incidents || []}
            activeInjuries={activeInjuries || []}
            wellness={wellness || []}
        />
    )
}
