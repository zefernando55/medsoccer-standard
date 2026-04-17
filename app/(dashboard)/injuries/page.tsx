import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import InjuriesPageClient from '@/components/InjuriesPageClient'

export default async function InjuriesPage({ searchParams }: { searchParams: Promise<{ teamId?: string }> }) {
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

    const canManage = ['admin', 'owner', 'fisio', 'readaptador', 'medico', 'superadmin'].includes(profile?.role || '')

    // Get injuries filtered by organization and team
    let injuriesQuery = supabase
        .from('injuries')
        .select(`
            *,
            player:players(id, name, number, photo_url, status, monthly_salary)
        `)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        injuriesQuery = injuriesQuery.eq('team_id', teamId)
    }

    // Get treatments filtered by organization and team
    let treatmentsQuery = supabase
        .from('treatments')
        .select('id, treatment_date, technique, player_id, injury_id')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        treatmentsQuery = treatmentsQuery.eq('team_id', teamId)
    }

    // Get all sessions filtered by organization and team
    let sessionsQuery = supabase
        .from('sessions')
        .select('id, session_date, phase, player_id, injury_id, session_type, duration_minutes, rpe')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        sessionsQuery = sessionsQuery.eq('team_id', teamId)
    }

    // Fetch injuries, treatments, and sessions in parallel
    const [injuriesRes, treatmentsRes, sessionsRes] = await Promise.all([
        injuriesQuery.order('injury_date', { ascending: false }),
        treatmentsQuery,
        sessionsQuery.order('session_date', { ascending: true })
    ])

    const injuries = injuriesRes.data
    const treatments = treatmentsRes.data
    const sessions = sessionsRes.data

    return (
        <InjuriesPageClient
            injuries={injuries || []}
            treatments={treatments || []}
            sessions={sessions || []}
        />
    )
}
