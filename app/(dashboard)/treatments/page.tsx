import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import TreatmentsPageClient from '@/components/TreatmentsPageClient'

export default async function TreatmentsPage({ searchParams }: { searchParams: Promise<{ teamId?: string }> }) {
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
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com')) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').limit(1).single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No hay organización vinculada a este perfil.</div>
    }

    const canManage = ['admin', 'owner', 'fisio', 'readaptador'].includes(profile?.role || '')

    // Fetch ALL Context Data in Parallel
    const [
        { data: treatments },
        { data: activeInjuries },
        { data: sessions },
        { data: players }
    ] = await Promise.all([
        supabase
            .from('treatments')
            .select(`
                *,
                player:players(id, name, number),
                fisio:profiles!treatments_fisio_id_fkey(full_name),
                staff:staff(id, first_name, last_name)
            `)
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .eq(teamId ? 'team_id' : 'organization_id', teamId || organizationId) // Trick to filter if teamId exists
            .order('treatment_date', { ascending: false })
            .order('treatment_time', { ascending: false })
            .limit(200),

        supabase
            .from('injuries')
            .select('id, diagnosis, player_id, injury_date, expected_recovery_date, medical_discharge_date, sport_discharge_date, competitive_discharge_date')
            .eq('organization_id', organizationId)
            .is('actual_recovery_date', null)
            .eq(teamId ? 'team_id' : 'organization_id', teamId || organizationId)
            .order('injury_date', { ascending: false }),

        supabase
            .from('sessions')
            .select('id, session_date, phase, readaptation_phase, injury_id, player_id')
            .eq('organization_id', organizationId)
            .eq('session_type', 'readaptation')
            .eq(teamId ? 'team_id' : 'organization_id', teamId || organizationId)
            .order('session_date', { ascending: false }),

        teamId
            ? supabase
                .from('players')
                .select('*, player_teams!inner(team_id)')
                .eq('organization_id', organizationId)
                .is('deleted_at', null)
                .eq('player_teams.team_id', teamId)
                .order('name')
            : supabase
                .from('players')
                .select('*, player_teams!left(team_id)')
                .eq('organization_id', organizationId)
                .is('deleted_at', null)
                .order('name')
    ])

    return (
        <TreatmentsPageClient
            treatments={treatments || []}
            activeInjuries={activeInjuries || []}
            sessions={sessions || []}
            players={players || []}
            organizationId={organizationId}
        />
    )
}
