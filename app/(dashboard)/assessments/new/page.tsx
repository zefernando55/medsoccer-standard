import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import NewAssessmentClient from '@/components/NewAssessmentClient'
import { hasPermission, Role } from '@/lib/permissions'

export const dynamic = 'force-dynamic'

export default async function NewAssessmentPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get user profile to check role and organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    const role = profile?.role as Role
    const organizationId = profile?.current_organization_id

    // Security check: must have create permission for assessments
    if (!hasPermission(role, 'assessments', 'create')) {
        redirect('/assessments')
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">Debe seleccionar una organización para crear una valoración.</div>
    }

    // Get players for the organization
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('number')

    return <NewAssessmentClient players={players || []} />
}
