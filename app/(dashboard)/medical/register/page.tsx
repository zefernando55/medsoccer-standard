import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import UnifiedMedicalRegistrationClient from '@/components/UnifiedMedicalRegistrationClient'

export default async function UnifiedRegistrationPage({
    searchParams
}: {
    searchParams: Promise<{ teamId?: string }>
}) {
    const { teamId } = await searchParams
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    const role = profile?.role
    const organizationId = profile?.current_organization_id
    const allowedRoles = ['medico', 'admin', 'owner', 'superadmin']

    if (!role || !allowedRoles.includes(role)) {
        redirect('/medical')
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No se ha seleccionado ninguna organización.</div>
    }

    // Fetch players for the selector
    let playersQuery = supabase
        .from('players')
        .select('*, player_teams!inner(team_id)')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        playersQuery = playersQuery.eq('player_teams.team_id', teamId)
    }

    const { data: players } = await playersQuery.order('name')

    return (
        <UnifiedMedicalRegistrationClient players={players || []} />
    )
}
