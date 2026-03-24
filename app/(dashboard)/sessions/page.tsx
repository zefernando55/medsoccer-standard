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

    // Define GPS metrics early to reuse
    const GPS_METRICS = `player_id, total_distance, player_load, total_distance_min, hsr_total, accelerations, decelerations, hmld, red_zone`

    // Parallelized Data Fetching
    const [
        { data: sessions },
        { data: players },
        { data: activeInjuries },
        { data: exercises },
        { data: staff },
        { data: wellness },
        { data: externalLoadList },
        { data: maxLoadData }
    ] = await Promise.all([
        // 1. Sessions (Limit 150 for performance, usually enough for a list)
        (() => {
            let query = supabase.from('sessions')
                .select('*, player:players(id, name, number, photo_url), injury:injuries(id, diagnosis)')
                .eq('organization_id', organizationId)
                .is('deleted_at', null)
            if (teamId) query = query.eq('team_id', teamId)
            return query.order('session_date', { ascending: false }).order('session_time', { ascending: false }).limit(150)
        })(),

        // 2. Players
        (() => {
            let query = supabase.from('players')
            if (teamId) {
                return query.select('id, name, number, photo_url, position, player_teams!inner(team_id)')
                    .eq('organization_id', organizationId)
                    .is('deleted_at', null)
                    .eq('player_teams.team_id', teamId).order('name')
            }
            return query.select('id, name, number, photo_url, position, player_teams!left(team_id)')
                .eq('organization_id', organizationId)
                .is('deleted_at', null).order('name')
        })(),

        // 3. Active Injuries
        (() => {
            let query = supabase.from('injuries').select('id, diagnosis, player_id, injury_date').eq('organization_id', organizationId).is('actual_recovery_date', null)
            if (teamId) query = query.eq('team_id', teamId)
            return query.order('injury_date', { ascending: false })
        })(),

        // 4. Exercises (Only needed for library search in preview/modals)
        supabase.from('exercises').select('id, name, type, subtype, photo_url, media_url').eq('organization_id', organizationId).order('name'),

        // 5. Staff
        supabase.from('staff').select('id, first_name, last_name, role').eq('organization_id', organizationId).eq('active', true).order('first_name'),

        // 6. Wellness (Today)
        (() => {
            const today = new Date().toLocaleDateString('en-CA')
            let query = supabase.from('wellness_logs').select('player_id, log_date, sleep_quality, fatigue, muscle_soreness, stress').eq('organization_id', organizationId).eq('log_date', today)
            if (teamId) query = query.eq('team_id', teamId)
            return query
        })(),

        // 7. External Load (latest records for the list)
        supabase.from('external_load')
            .select(`id, session_id, ${GPS_METRICS}`)
            .eq('organization_id', organizationId)
            .order('date', { ascending: false })
            .limit(300),

        // 8. Max Match Load (Limit to latest 1000 match records for performance)
        supabase.from('external_load')
            .select(GPS_METRICS)
            .eq('organization_id', organizationId)
            .eq('session_type', 'match')
            .order('date', { ascending: false })
            .limit(1000)
    ])

    return (
        <SessionsPageClient
            sessions={sessions || []}
            players={players || []}
            activeInjuries={activeInjuries || []}
            canManage={canManage}
            exercises={exercises || []}
            staff={staff || []}
            wellness={wellness || []}
            externalLoadProps={externalLoadList || []}
            maxLoadDataProps={maxLoadData || []}
        />
    )
}
