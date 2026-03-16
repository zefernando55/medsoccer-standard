import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import MedicalDashboardClient from './MedicalDashboardClient'

export default async function MedicalDashboard({ searchParams }: { searchParams: Promise<{ teamId?: string }> }) {
    const { teamId } = await searchParams
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    const userId = user.id

    // Get user profile and current organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    // Only doctors, owners, and superadmins can access
    const isSuperAdminEmail = user.email === 'zefernando55@icloud.com' || user.email === 'zefernando55@gmail.com'
    if (profile?.role !== 'medico' && profile?.role !== 'owner' && profile?.role !== 'superadmin' && !isSuperAdminEmail) {
        redirect('/injuries')
    }

    let organizationId = profile?.current_organization_id

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No hay organización vinculada a este perfil.</div>
    }

    // Get injuries filtered by team
    let injuriesQuery = supabase
        .from('injuries')
        .select('id, injury_date, competitive_discharge_date')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        injuriesQuery = injuriesQuery.eq('team_id', teamId)
    }

    const { data: injuries } = await injuriesQuery

    const activeInjuries = (injuries || []).filter(i => !i.competitive_discharge_date).length

    // Calculate injury incidence (injuries per 1000 hours - simplified)
    const totalInjuries = injuries?.length || 0
    const injuryIncidence = totalInjuries > 0 ? (totalInjuries / 12).toFixed(1) : '0' // Simplified calculation

    // Get consultations filtered by team
    let consultationsQuery = supabase
        .from('medical_consultations')
        .select('id, consultation_date')
        .eq('organization_id', organizationId)

    if (teamId) {
        consultationsQuery = consultationsQuery.eq('team_id', teamId)
    }

    const { data: allConsultationsData, error: consultError } = await consultationsQuery

    if (consultError) {
        console.error('Error fetching consultations:', JSON.stringify(consultError))
    }

    const now = new Date()
    const currentMonth = now.getMonth() // 0-indexed (Feb is 1)
    const currentYear = now.getFullYear()

    const monthConsultationsData = (allConsultationsData || []).filter(c => {
        if (!c.consultation_date) return false
        const d = new Date(c.consultation_date)
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear
    })

    const monthConsultations = monthConsultationsData.length
    const grandTotalConsultations = allConsultationsData?.length || 0
    const totalDaysOff = 0 // Column days_off doesn't exist in medical_consultations

    // Get players filtered by team
    let playersQuery = supabase
        .from('players')
        .select('id, name, photo_url, user_id, player_teams!left(team_id)')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    if (teamId) {
        playersQuery = supabase
            .from('players')
            .select('id, name, photo_url, user_id, player_teams!inner(team_id)')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .eq('player_teams.team_id', teamId)
    }

    const { data: players, error: playersError } = await playersQuery.order('name')

    if (playersError) {
        console.error('CRITICAL: Error fetching players:', playersError)
    } else {
        console.log('Successfully fetched players count:', players?.length || 0)
    }

    return (
        <MedicalDashboardClient
            activeInjuries={activeInjuries}
            injuryIncidence={injuryIncidence}
            monthConsultations={monthConsultations}
            grandTotalConsultations={grandTotalConsultations}
            totalDaysOff={totalDaysOff}
            players={players || []}
            organizationId={organizationId}
            userId={userId}
        />
    )
}
