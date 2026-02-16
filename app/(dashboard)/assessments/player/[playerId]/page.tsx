import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PlayerAssessmentsDashboard from '@/components/PlayerAssessmentsDashboard'

export default async function PlayerAssessmentsPage({ params }: { params: Promise<{ playerId: string }> }) {
    const { playerId } = await params
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get player info
    const { data: player } = await supabase
        .from('players')
        .select('id, name, number, position, photo_url')
        .eq('id', playerId)
        .single()

    if (!player) {
        redirect('/assessments')
    }

    // Get all assessments for this player
    const { data: fieldTests } = await supabase
        .from('field_tests')
        .select('*')
        .eq('player_id', playerId)
        .order('assessment_date', { ascending: false })

    const { data: strengthTests } = await supabase
        .from('strength_assessments')
        .select('*')
        .eq('player_id', playerId)
        .order('assessment_date', { ascending: false })

    const { data: sprintKinematics } = await supabase
        .from('sprint_kinematics')
        .select('*')
        .eq('player_id', playerId)
        .order('assessment_date', { ascending: false })

    const { data: jumpTests } = await supabase
        .from('jump_tests')
        .select('*')
        .eq('player_id', playerId)
        .order('assessment_date', { ascending: false })

    const { data: mobilityTests } = await supabase
        .from('mobility_assessments')
        .select('*')
        .eq('player_id', playerId)
        .order('assessment_date', { ascending: false })

    const { data: bodyComposition } = await supabase
        .from('body_composition')
        .select('*')
        .eq('player_id', playerId)
        .order('assessment_date', { ascending: false })

    const { data: valdTests } = await supabase
        .from('vald_tests')
        .select('*')
        .eq('player_id', playerId)
        .order('test_date', { ascending: false })

    const { data: performanceResults } = await supabase
        .from('performance_test_results')
        .select('*')
        .eq('player_id', playerId)
        .order('assessment_date', { ascending: false })

    const { data: genericAssessments } = await supabase
        .from('assessments')
        .select('*')
        .eq('player_id', playerId)
        .order('assessment_date', { ascending: false })

    return (
        <PlayerAssessmentsDashboard
            player={player}
            fieldTests={fieldTests || []}
            strengthTests={strengthTests || []}
            sprintKinematics={sprintKinematics || []}
            jumpTests={jumpTests || []}
            mobilityTests={mobilityTests || []}
            bodyComposition={bodyComposition || []}
            valdTests={valdTests || []}
            performanceResults={performanceResults || []}
            genericAssessments={genericAssessments || []}
        />
    )
}
