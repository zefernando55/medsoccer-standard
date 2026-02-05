export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import DashboardClient from '@/components/DashboardClient'
import { redirect } from 'next/navigation'

interface DashboardStats {
    totalPlayers: number
    disponibles: number
    enTratamiento: number
    lesionados: number
    totalTreatments: number
    totalInjuries: number
}

export default async function DashboardPage() {
    const supabase = await createClient()

    // Get current user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null

    // Get user profile
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()

    // Redirect players to their mobile view
    if (profile?.role === 'jugador') {
        redirect('/mobile-demo')
    }

    const { data: players } = await supabase
        .from('players')
        .select('*')
        .is('deleted_at', null)
        .order('name')

    // --- DATA FETCHING: INJURIES ---
    const { data: activeInjuries } = await supabase
        .from('injuries')
        .select('*, player:players(*)')
        .is('competitive_discharge_date', null)
        .is('deleted_at', null)
        .order('injury_date', { ascending: false })

    // Fetch recent sessions for phase overrides
    const { data: recentSessions } = await supabase
        .from('sessions')
        .select('*')
        .is('deleted_at', null)
        .order('session_date', { ascending: false })
        .limit(500)

    const injuredPlayerIds = new Set(activeInjuries?.map(i => i.player_id) || [])

    // --- Stats Calculations ---
    const stats: DashboardStats = {
        totalPlayers: players?.length || 0,
        disponibles: (players?.length || 0) - injuredPlayerIds.size,
        enTratamiento: activeInjuries?.filter(i => i.medical_discharge_date && !i.sport_discharge_date).length || 0,
        lesionados: activeInjuries?.length || 0,
        totalTreatments: 0,
        totalInjuries: 0,
    }

    // --- KPI 1: Injury Ratio ---
    const weeklyHoursPerPlayer = 8
    const totalExposureHours = (players?.length || 1) * weeklyHoursPerPlayer * 4
    const injuryRatio = totalExposureHours > 0 ? ((stats.lesionados / totalExposureHours) * 1000).toFixed(1) : '0.0'

    // --- KPI 2: Avg Wellness & Chart Data ---
    // Fetch last 7 days of logs
    const today = new Date()
    const sevenDaysAgo = new Date(today)
    sevenDaysAgo.setDate(today.getDate() - 6)

    const { data: logs } = await supabase
        .from('wellness_logs')
        .select('log_date, sleep_quality, stress_level, fatigue_level, pain_level, mood_level')
        .gte('log_date', sevenDaysAgo.toISOString().split('T')[0])
        .order('log_date', { ascending: true })

    // Group logs by date to get averages for Chart
    const dailyStats: Record<string, { sum: number, count: number, load: number }> = {}

    // Initialize last 7 days keys
    for (let i = 0; i < 7; i++) {
        const d = new Date(sevenDaysAgo)
        d.setDate(d.getDate() + i)
        const dateStr = d.toISOString().split('T')[0]
        // Mock Load variation for demo
        const randomLoad = 2000 + Math.random() * 800
        dailyStats[dateStr] = { sum: 0, count: 0, load: Math.floor(randomLoad) }
    }

    logs?.forEach(log => {
        const dateStr = log.log_date
        if (dailyStats[dateStr]) {
            // Norm score 1-5 (Now 5 items: sleep, stress, fatigue, pain, mood)
            const score = (
                (log.sleep_quality || 3) +
                (6 - (log.stress_level || 3)) +
                (6 - (log.fatigue_level || 3)) +
                (6 - (log.pain_level || 3)) +
                (log.mood_level || 3)
            ) / 5
            dailyStats[dateStr].sum += score
            dailyStats[dateStr].count += 1
        }
    })

    const wellnessChartData = Object.entries(dailyStats).map(([date, data]) => ({
        date: new Date(date).toLocaleDateString('es-ES', { weekday: 'short' }), // Lun, Mar
        wellness: data.count > 0 ? parseFloat((data.sum / data.count).toFixed(1)) : 3, // default median if no data
        load: data.load
    }))

    // Avg wellness for KPI
    const lastDayData = Object.values(dailyStats).pop()
    const currentWellness = lastDayData && lastDayData.count > 0 ? (lastDayData.sum / lastDayData.count).toFixed(1) : '3.5'
    const wellnessColor = parseFloat(currentWellness as string) < 3 ? 'danger' : parseFloat(currentWellness as string) < 4 ? 'warning' : 'success'

    // Load KPI
    const avgLoad = 2450

    // --- LISTS DATA ---
    const sortedInjuries = [...(activeInjuries || [])].sort((a, b) => b.injury_date.localeCompare(a.injury_date))

    // Filter Incidents: Logic changed to only show TODAY's incidents as "Alerts"
    // Older active incidents remain in DB/History but don't show as a daily alert bell
    const todayStr = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in local time

    // We need to fetch created_at timestamp to filter inside JS or DB
    // Since we need to match local "today", it's safer to fetch active ones and filter in JS if timezone is tricky,
    // OR use DB filter if we assume DB stores UTC and we query range.
    // Simpler approach: Fetch active, then filter in JS to match "Today" logic requested.

    // Simplified: Fetch more incidents to handle history
    const { data: allIncidents } = await supabase
        .from('incidents')
        .select('*, players(name)')
        .order('created_at', { ascending: false })
        .limit(50)

    // Helper: Sortable Alert Object
    const mapToAlert = (inc: any) => ({
        id: inc.id,
        type: inc.type,
        title: inc.title,
        player: inc.players?.name,
        msg: inc.description || 'Sin observaciones',
        fullDescription: `Tipo: ${inc.title}\nObservaciones: ${inc.description}`,
        timestamp: new Date(inc.created_at).getTime(),
        resolvedAt: inc.resolved_at ? new Date(inc.resolved_at).getTime() : null,
        priority: inc.priority || 'medium',
        active: inc.active
    })

    const todayAlerts = allIncidents
        ?.filter(inc => inc.created_at.startsWith(todayStr))
        ?.map(mapToAlert) || []

    const historyAlerts = allIncidents
        ?.filter(inc => !inc.created_at.startsWith(todayStr))
        ?.map(mapToAlert) || []

    // Helper to format date relative to today
    const formatAlertDate = (ts: number) => {
        const d = new Date(ts)
        const today = new Date()
        const isToday = d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear()
        return isToday ? `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}` : d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' })
    }

    const todayAlertsFormatted = todayAlerts.map(alert => ({
        ...alert,
        date: formatAlertDate(alert.timestamp)
    }))

    const historyAlertsFormatted = historyAlerts.map(alert => ({
        ...alert,
        date: alert.resolvedAt ? `Resuelto: ${formatAlertDate(alert.resolvedAt)}` : formatAlertDate(alert.timestamp)
    }))

    // --- PIE CHART DATA ---
    const statusData = [
        { name: 'Disponibles', value: stats.disponibles, color: '#10B981' },
        { name: 'Readaptación', value: stats.enTratamiento, color: '#F59E0B' }, // Yellow group
        { name: 'Rehabilitación', value: stats.lesionados, color: '#EF4444' } // Red group
    ].filter(d => d.value > 0)
    return (
        <DashboardClient
            profile={profile}
            stats={stats}
            injuryRatio={injuryRatio}
            currentWellness={currentWellness}
            wellnessColor={wellnessColor}
            avgLoad={avgLoad}
            statusData={statusData}
            wellnessChartData={wellnessChartData}
            activeInjuries={activeInjuries || []}
            recentSessions={recentSessions || []}
            todayAlerts={todayAlertsFormatted}
            historyAlerts={historyAlertsFormatted}
        />
    )
}
