import { createClient } from '@/lib/supabase/server'
import AssessmentsTeamDashboard from '@/components/AssessmentsTeamDashboard'

export const dynamic = 'force-dynamic'

export default async function AssessmentsPage() {
    const supabase = await createClient()

    // Get all players
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .is('deleted_at', null)
        .order('number')

    // Get recent field tests (last 30 days)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const { data: fieldTests } = await supabase
        .from('field_tests')
        .select('*')
        .gte('assessment_date', thirtyDaysAgo.toISOString().split('T')[0])

    const { data: strengthTests } = await supabase
        .from('strength_assessments')
        .select('*')
        .gte('assessment_date', thirtyDaysAgo.toISOString().split('T')[0])

    const { data: jumpTests } = await supabase
        .from('jump_tests')
        .select('*')
        .gte('assessment_date', thirtyDaysAgo.toISOString().split('T')[0])

    const { data: bodyComposition } = await supabase
        .from('body_composition')
        .select('*')
        .gte('assessment_date', thirtyDaysAgo.toISOString().split('T')[0])

    const { data: valdTests } = await supabase
        .from('vald_tests')
        .select('*')
        .gte('test_date', thirtyDaysAgo.toISOString().split('T')[0])

    const { data: performanceResults } = await supabase
        .from('performance_test_results')
        .select('*')
        .gte('assessment_date', thirtyDaysAgo.toISOString().split('T')[0])

    const { data: mobilityTests } = await supabase
        .from('mobility_assessments')
        .select('*')
        .gte('assessment_date', thirtyDaysAgo.toISOString().split('T')[0])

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
        />
    )
}
