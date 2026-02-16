import { createClient } from '@/lib/supabase/server'
import AssessmentsTeamDashboard from '@/components/AssessmentsTeamDashboard'

export const dynamic = 'force-dynamic'

export default async function AssessmentsPage() {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null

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

    // Check if VALD is configured
    const { data: valdConfig } = await supabase
        .from('integrations_config')
        .select('id, sync_enabled')
        .eq('platform', 'vald')
        .eq('organization_id', organizationId)
        .single()

    const isValdConfigured = !!valdConfig;

    // Get all players for this organization
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('number')

    // Get recent field tests (last 30 days)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const dateStr = thirtyDaysAgo.toISOString().split('T')[0]

    const { data: fieldTests } = await supabase
        .from('field_tests')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    const { data: strengthTests } = await supabase
        .from('strength_assessments')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    const { data: jumpTests } = await supabase
        .from('jump_tests')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    const { data: bodyComposition } = await supabase
        .from('body_composition')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    const { data: valdTests } = await supabase
        .from('vald_tests')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('test_date', dateStr)

    const { data: performanceResults } = await supabase
        .from('performance_test_results')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    const { data: mobilityTests } = await supabase
        .from('mobility_assessments')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    const { data: genericAssessments } = await supabase
        .from('assessments')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    return (
        <AssessmentsTeamDashboard
            players={players || []}
            fieldTests={fieldTests || []}
            strengthTests={strengthTests || []}
            jumpTests={jumpTests || []}
            bodyComposition={bodyComposition || []}
            valdTests={valdTests || []}
            performanceResults={performanceResults || []}
            mobilityTests={mobilityTests || []}
            genericAssessments={genericAssessments || []}
            isValdConfigured={isValdConfigured}
        />
    )
}
