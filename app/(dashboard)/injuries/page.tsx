import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import InjuriesPageClient from '@/components/InjuriesPageClient'

export default async function InjuriesPage() {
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

    // Get injuries filtered by organization
    let injuries = []
    const { data: injuriesWithSalary, error: injuriesError } = await supabase
        .from('injuries')
        .select(`
            *,
            player:players(id, name, number, photo_url, status, monthly_salary)
        `)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('injury_date', { ascending: false })

    if (injuriesError) {
        const { data: injuriesLegacy } = await supabase
            .from('injuries')
            .select(`
                *,
                player:players(id, name, number, photo_url, status)
            `)
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .order('injury_date', { ascending: false })
        injuries = injuriesLegacy || []
    } else {
        injuries = injuriesWithSalary || []
    }

    // Get treatments filtered by organization
    const { data: treatments } = await supabase
        .from('treatments')
        .select('id, treatment_date, technique, player_id, injury_id')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    // Get all sessions filtered by organization
    let sessions = null
    const { data: sessionsWithFilter, error: filterError } = await supabase
        .from('sessions')
        .select('id, session_date, phase, player_id, injury_id, session_type, duration_minutes, rpe')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('session_date', { ascending: true })

    if (filterError && filterError.code === '42703') {
        const { data: sessionsWithoutFilter } = await supabase
            .from('sessions')
            .select('id, session_date, phase, player_id, injury_id, session_type, duration_minutes, rpe')
            .eq('organization_id', organizationId)
            .order('session_date', { ascending: true })
        sessions = sessionsWithoutFilter
    } else {
        sessions = sessionsWithFilter
    }

    return (
        <InjuriesPageClient
            injuries={injuries || []}
            treatments={treatments || []}
            sessions={sessions || []}
        />
    )
}
