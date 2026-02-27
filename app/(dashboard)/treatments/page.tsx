import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import TreatmentsPageClient from '@/components/TreatmentsPageClient'

export default async function TreatmentsPage() {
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

    // Get treatments filtered by organization
    const { data: treatments } = await supabase
        .from('treatments')
        .select(`
            *,
            player:players(id, name, number),
            fisio:profiles!treatments_fisio_id_fkey(full_name),
            staff:staff(id, first_name, last_name)
        `)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('treatment_date', { ascending: false })
        .order('treatment_time', { ascending: false })
        .limit(200)

    // Get active injuries filtered by organization
    const { data: activeInjuries } = await supabase
        .from('injuries')
        .select('id, diagnosis, player_id, injury_date, expected_recovery_date, medical_discharge_date, sport_discharge_date, competitive_discharge_date')
        .eq('organization_id', organizationId)
        .is('actual_recovery_date', null)
        .order('injury_date', { ascending: false })

    // Get readaptation sessions for phase calculation
    const { data: sessions } = await supabase
        .from('sessions')
        .select('id, session_date, phase, readaptation_phase, injury_id, player_id')
        .eq('organization_id', organizationId)
        .eq('session_type', 'readaptation')
        .order('session_date', { ascending: false })

    // Get players filtered by organization
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('name')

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
