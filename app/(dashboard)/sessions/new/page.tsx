import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import NewSessionClient from './NewSessionClient'

export default async function NewSessionPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined, teamId?: string }>
}) {
    const { teamId, copy_from } = await searchParams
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

    let initialSessionData = null
    if (copy_from && typeof copy_from === 'string') {
        const { data } = await supabase
            .from('sessions')
            .select('*')
            .eq('id', copy_from)
            .single()

        if (data) {
            const { id, created_at, updated_at, session_date, rpe, photo_url, ...rest } = data
            initialSessionData = {
                ...rest,
                session_date: new Date().toISOString().split('T')[0],
                rpe: null,
                photo_url: '',
            }
        }
    }

    // 1. Fetch Players
    let playersQuery = supabase
        .from('players')
        .select('*, player_teams!inner(team_id)')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        playersQuery = playersQuery.eq('player_teams.team_id', teamId)
    }

    const { data: players } = await playersQuery.order('name')

    // 2. Fetch Active Injuries
    let injuriesQuery = supabase
        .from('injuries')
        .select('*')
        .eq('organization_id', organizationId)
        .is('actual_recovery_date', null)

    if (teamId) {
        injuriesQuery = injuriesQuery.eq('team_id', teamId)
    }

    const { data: activeInjuries } = await injuriesQuery.order('injury_date', { ascending: false })

    // 3. Fetch Exercises
    const { data: exercises } = await supabase
        .from('exercises')
        .select('*')
        .eq('organization_id', organizationId)
        .order('name')

    // 4. Fetch Staff
    const { data: staff } = await supabase
        .from('staff')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('active', true)
        .order('first_name')

    // 5. Fetch Today's Wellness
    const today = new Date().toLocaleDateString('en-CA')
    const { data: wellness } = await supabase
        .from('wellness_logs')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('log_date', today)

    return (
        <NewSessionClient
            players={players || []}
            activeInjuries={activeInjuries || []}
            exercises={exercises || []}
            staff={staff || []}
            initialData={initialSessionData || undefined}
            wellness={wellness || []}
        />
    )
}
