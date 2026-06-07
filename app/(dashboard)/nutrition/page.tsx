import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import NutritionOverviewClient from './NutritionOverviewClient'

export default async function NutritionOverview({
    searchParams
}: {
    searchParams: Promise<{ teamId?: string }>
}) {
    const { teamId } = await searchParams
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    // Get user profile and current organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    // 0. Only specific roles can access
    const isSuperAdminEmail = user.email === 'zefernando55@icloud.com' || user.email === 'zefernando55@gmail.com'
    const allowedRoles = ['nutricionista', 'medico', 'owner', 'admin', 'superadmin']
    if (!allowedRoles.includes(profile?.role || '') && !isSuperAdminEmail) {
        redirect('/')
    }

    let organizationId = profile?.current_organization_id

    // Fallback for Super Admin
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com')) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').limit(1).single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No hay organización vinculada a este perfil.</div>
    }

    const todayDate = new Date().toISOString().split('T')[0]

    console.log('🔍 DEBUG - Organization ID:', organizationId)
    console.log('🔍 DEBUG - Today:', todayDate)

    // Get active supplement guidelines count
    let supplementsQuery = supabase
        .from('nutrition_supplements')
        .select('start_date, end_date')
        .eq('organization_id', organizationId)

    if (teamId) {
        supplementsQuery = supplementsQuery.eq('team_id', teamId)
    }

    const { data: allSupplements, error: suppError } = await supplementsQuery

    console.log('🔍 DEBUG - All Supplements:', allSupplements)
    console.log('🔍 DEBUG - Supplements Error:', suppError)

    const activePautas = (allSupplements || []).filter(s => {
        const startDate = new Date(s.start_date)
        const endDate = s.end_date ? new Date(s.end_date) : null
        const today = new Date(todayDate)
        const isActive = startDate <= today && (!endDate || endDate >= today)
        console.log(`  - Pauta: start=${s.start_date}, end=${s.end_date}, isActive=${isActive}`)
        return isActive
    }).length

    console.log('🔍 DEBUG - Active Pautas Count:', activePautas)

    // Get average hydration score from last 7 days (for the stat)
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    let hydrationQuery = supabase
        .from('hydration_logs')
        .select('*')
        .eq('organization_id', organizationId)

    if (teamId) {
        hydrationQuery = hydrationQuery.eq('team_id', teamId)
    }

    const { data: hydrationLogs, error: hydrationError } = await hydrationQuery
        .order('date', { ascending: false })

    console.log('🔍 DEBUG - Hydration Logs Count:', hydrationLogs?.length)

    // Calculate average hydration score (for the stat - last 7 days)
    let avgHydration = 0
    if (hydrationLogs && hydrationLogs.length > 0) {
        const recentLogs = hydrationLogs.filter(l => new Date(l.date) >= sevenDaysAgo)
        const scores = recentLogs.map(log => {
            let score = 0
            let factors = 0
            if (log.pre_weight && log.post_weight) {
                const weightLoss = ((log.pre_weight - log.post_weight) / log.pre_weight) * 100
                score += weightLoss < 2 ? 100 : Math.max(0, 100 - (weightLoss - 2) * 20)
                factors++
            }
            if (log.urine_color) {
                score += log.urine_color <= 3 ? 100 : Math.max(0, 100 - (log.urine_color - 3) * 15)
                factors++
            }
            if (log.sosm) {
                const sosmScore = log.sosm <= 65 ? 100 : Math.max(0, 100 - (log.sosm - 65) * 1.2)
                score += sosmScore
                factors++
            }
            return factors > 0 ? score / factors : 0
        })

        if (scores.length > 0) {
            avgHydration = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        }
    }

    let menusQuery = supabase
        .from('weekly_menus')
        .select('id')
        .eq('organization_id', organizationId)
        .eq('status', 'sent')

    if (teamId) {
        menusQuery = menusQuery.eq('team_id', teamId)
    }

    const { data: allMenus } = await menusQuery

    const activeMenus = (allMenus || []).length

    // Fetch players for the filter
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

    const { data: players } = await playersQuery.order('number')

    // Fetch today's intake logs
    let intakeQuery = supabase
        .from('nutrition_intake_logs')
        .select('*')
        .eq('date', todayDate)
        .eq('organization_id', organizationId)

    if (teamId) {
        intakeQuery = intakeQuery.eq('team_id', teamId)
    }

    const { data: todayLogs } = await intakeQuery

    let upcomingSuppQuery = supabase
        .from('nutrition_supplements')
        .select(`
            id,
            start_date,
            end_date,
            days_of_week,
            player_id,
            player:players(id, name, photo_url, number),
            supplement_items:nutrition_supplement_items(id, supplement_name, timing, dosage, type)
        `)
        .eq('organization_id', organizationId)

    if (teamId) {
        upcomingSuppQuery = upcomingSuppQuery.eq('team_id', teamId)
    }

    const { data: upcomingSupplements } = await upcomingSuppQuery

    const todayDayOfWeek = new Date().getDay()
    const filteredUpcoming = (upcomingSupplements || []).filter(supp => {
        const startDate = new Date(supp.start_date)
        const endDate = supp.end_date ? new Date(supp.end_date) : null
        const today = new Date(todayDate)
        const inDateRange = startDate <= today && (!endDate || endDate >= today)
        const inDayOfWeek = !supp.days_of_week || supp.days_of_week.length === 0 || supp.days_of_week.includes(todayDayOfWeek)
        return inDateRange && inDayOfWeek
    })

    const upcomingSchedule = filteredUpcoming.map(supp => {
        const player = (supp.player as any) || { name: 'Desconocido', id: supp.player_id }
        const log = todayLogs?.find(l => l.pauta_id === supp.id && l.player_id === player.id)

        return {
            id: supp.id,
            player_id: player.id,
            player_name: player.name,
            player_photo: player.photo_url,
            player_number: player.number,
            items: supp.supplement_items || [],
            completed: log?.completed || false,
            completed_item_ids: log?.completed_item_ids || [],
            time: 'Hoy'
        }
    })

    return (
        <NutritionOverviewClient
            activePautas={activePautas}
            avgHydration={avgHydration}
            activeMenus={activeMenus}
            allSupplements={allSupplements || []}
            allHydrationLogs={hydrationLogs || []}
            upcomingSchedule={upcomingSchedule}
            players={players || []}
            todayLogs={todayLogs || []}
        />
    )
}
