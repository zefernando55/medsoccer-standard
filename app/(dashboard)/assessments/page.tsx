import { createClient } from '@/lib/supabase/server'
import AssessmentsTeamDashboard from '@/components/AssessmentsTeamDashboard'

export const dynamic = 'force-dynamic'

export default async function AssessmentsPage({
    searchParams
}: {
    searchParams: Promise<{ teamId?: string }>
}) {
    const { teamId } = await searchParams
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
    let playersQuery = supabase
        .from('players')
        .select('*, player_teams!left(team_id)')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        playersQuery = supabase
            .from('players')
            .select('*, player_teams!inner(team_id)')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .eq('player_teams.team_id', teamId)
    }

    const { data: players } = await playersQuery.order('name')

    // Get recent field tests (last 30 days)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const dateStr = thirtyDaysAgo.toISOString().split('T')[0]

    let fieldTestsQuery = supabase
        .from('field_tests')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    if (teamId) {
        fieldTestsQuery = fieldTestsQuery.eq('team_id', teamId)
    }

    const { data: fieldTests } = await fieldTestsQuery

    let strengthTestsQuery = supabase
        .from('strength_assessments')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    if (teamId) {
        strengthTestsQuery = strengthTestsQuery.eq('team_id', teamId)
    }

    const { data: strengthTests } = await strengthTestsQuery

    let jumpTestsQuery = supabase
        .from('jump_tests')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    if (teamId) {
        jumpTestsQuery = jumpTestsQuery.eq('team_id', teamId)
    }

    const { data: jumpTests } = await jumpTestsQuery

    let bodyCompositionQuery = supabase
        .from('body_composition')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    if (teamId) {
        bodyCompositionQuery = bodyCompositionQuery.eq('team_id', teamId)
    }

    const { data: bodyComposition } = await bodyCompositionQuery

    let valdTestsQuery = supabase
        .from('vald_tests')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('test_date', dateStr)

    if (teamId) {
        valdTestsQuery = valdTestsQuery.eq('team_id', teamId)
    }

    const { data: valdTests } = await valdTestsQuery

    let performanceResultsQuery = supabase
        .from('performance_test_results')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    if (teamId) {
        performanceResultsQuery = performanceResultsQuery.eq('team_id', teamId)
    }

    const { data: performanceResults } = await performanceResultsQuery

    let mobilityTestsQuery = supabase
        .from('mobility_assessments')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    if (teamId) {
        mobilityTestsQuery = mobilityTestsQuery.eq('team_id', teamId)
    }

    const { data: mobilityTests } = await mobilityTestsQuery

    let genericAssessmentsQuery = supabase
        .from('assessments')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('assessment_date', dateStr)

    if (teamId) {
        genericAssessmentsQuery = genericAssessmentsQuery.eq('team_id', teamId)
    }

    const { data: genericAssessments } = await genericAssessmentsQuery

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
