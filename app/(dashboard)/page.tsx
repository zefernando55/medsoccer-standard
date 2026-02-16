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
    totalDaysLost: number
    totalCost: number
}

export default async function DashboardPage() {
    const supabase = await createClient()

    // Get current user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null

    // Get user profile and organization
    let { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    let organizationId = profile?.current_organization_id

    // Force Superadmin Role/Fallback
    if (user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com') {
        profile = { role: 'owner', current_organization_id: organizationId } as any
    }

    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com')) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').limit(1).single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No hay organización vinculada a este perfil.</div>
    }

    // Redirect players to their real profile
    if (profile?.role === 'jugador') {
        const { data: player } = await supabase
            .from('players')
            .select('id')
            .eq('user_id', user.id)
            .eq('organization_id', organizationId)
            .single()

        if (player) {
            redirect(`/players/${player.id}`)
        } else {
            redirect('/mobile-demo')
        }
    }

    const { data: players } = await supabase
        .from('players')
        .select('*')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('name')

    // --- DATA FETCHING: ALL INJURIES ---
    const { data: allInjuries } = await supabase
        .from('injuries')
        .select('*, player:players(*)')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('injury_date', { ascending: false })

    const activeInjuries = allInjuries?.filter(i => !i.competitive_discharge_date) || []

    // Fetch recent sessions
    const { data: recentSessions } = await supabase
        .from('sessions')
        .select('*')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('session_date', { ascending: false })
        .limit(500)

    const injuredPlayerIds = new Set(activeInjuries.map(i => i.player_id))

    // --- Stats Calculations ---
    let totalDaysLost = 0
    let totalCost = 0
    const injuryTypeCounts: Record<string, number> = {}

    allInjuries?.forEach(injury => {
        // Days Lost Calculation
        const start = new Date(injury.injury_date)
        const end = injury.competitive_discharge_date ? new Date(injury.competitive_discharge_date) : new Date()
        const diffTime = Math.abs(end.getTime() - start.getTime())
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
        totalDaysLost += diffDays

        // Cost Calculation
        const salary = injury.player?.monthly_salary || 0
        if (salary > 0) {
            totalCost += (diffDays * (salary / 30))
        }

        // Type Distribution
        const type = injury.injury_type || 'Desconocido'
        injuryTypeCounts[type] = (injuryTypeCounts[type] || 0) + 1
    })

    const stats: DashboardStats = {
        totalPlayers: players?.length || 0,
        disponibles: (players?.length || 0) - injuredPlayerIds.size,
        enTratamiento: activeInjuries.filter(i => i.medical_discharge_date && !i.sport_discharge_date).length,
        lesionados: activeInjuries.length,
        totalTreatments: 0,
        totalInjuries: allInjuries?.length || 0,
        totalDaysLost,
        totalCost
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
        .eq('organization_id', organizationId)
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

    // --- ACWR CALCULATION FOR TEAM ---
    // Need 28 days for chronic load calculation
    const twentyEightDaysAgo = new Date(today)
    twentyEightDaysAgo.setDate(today.getDate() - 28)

    const { data: rpeLogsData } = await supabase.from('rpe_logs')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('created_at', twentyEightDaysAgo.toISOString())

    const { data: sessionRpe } = await supabase.from('sessions')
        .select('player_id, rpe, duration_minutes, session_date')
        .eq('organization_id', organizationId)
        .gte('session_date', twentyEightDaysAgo.toISOString().split('T')[0])
        .not('rpe', 'is', null)

    // Calculate Team ACWR
    const internalMap: Record<string, any> = {}
    const allInternalDates = new Set([
        ...(rpeLogsData?.map(r => r.created_at.split('T')[0]) || []),
        ...(sessionRpe?.map(s => s.session_date) || [])
    ])

    allInternalDates.forEach(date => {
        if (!date) return
        if (!internalMap[date]) {
            internalMap[date] = { date, load: 0, loadCount: 0 }
        }

        const dayRpeLogs = (rpeLogsData as any[])?.filter(r => r.created_at.split('T')[0] === date) || []
        const daySessionRpe = (sessionRpe as any[])?.filter(s => s.session_date === date) || []

        dayRpeLogs.forEach(r => {
            internalMap[date].load += (r.rpe_value * (r.session_duration || 90))
            internalMap[date].loadCount++
        })
        daySessionRpe.forEach(s => {
            internalMap[date].load += (s.rpe * (s.duration_minutes || 90))
            internalMap[date].loadCount++
        })
    })

    const sortedInternalDates = Array.from(allInternalDates).sort()
    const teamInternalStats: any[] = []

    let acuteEWMA = 0
    let chronicEWMA = 0
    const lambdaAcute = 2 / (7 + 1)
    const lambdaChronic = 2 / (28 + 1)

    sortedInternalDates.forEach((date, i) => {
        const day = internalMap[date]
        const avgDayLoad = day.loadCount > 0 ? day.load / day.loadCount : 0

        if (i === 0) {
            acuteEWMA = avgDayLoad
            chronicEWMA = avgDayLoad
        } else {
            acuteEWMA = (avgDayLoad * lambdaAcute) + ((1 - lambdaAcute) * acuteEWMA)
            chronicEWMA = (avgDayLoad * lambdaChronic) + ((1 - lambdaChronic) * chronicEWMA)
        }

        const acwr = chronicEWMA === 0 ? 0 : Number((acuteEWMA / chronicEWMA).toFixed(2))

        // Only show last 7 days in chart
        if (date >= sevenDaysAgo.toISOString().split('T')[0]) {
            teamInternalStats.push({
                date,
                label: new Date(date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' }),
                acwr
            })
        }
    })

    // Calculate per-player ACWR for alerts
    const playersWithAlerts = players?.map(p => {
        const pRpeLogs = (rpeLogsData as any[])?.filter(r => r.player_id === p.id) || []
        const pSessionRpe = (sessionRpe as any[])?.filter(s => s.player_id === p.id) || []

        const allRpeValues = [
            ...pRpeLogs.map(r => ({ rpe: r.rpe_value, duration: r.session_duration || 90, date: r.created_at.split('T')[0] })),
            ...pSessionRpe.map(s => ({ rpe: s.rpe, duration: s.duration_minutes || 90, date: s.session_date }))
        ]

        if (allRpeValues.length === 0) return null

        // Sort by date
        allRpeValues.sort((a, b) => a.date.localeCompare(b.date))

        // Group by date and calculate daily load
        const dailyLoads: Record<string, number> = {}
        allRpeValues.forEach(val => {
            if (!dailyLoads[val.date]) {
                dailyLoads[val.date] = 0
            }
            dailyLoads[val.date] += val.rpe * val.duration
        })

        // Calculate ACWR using sorted dates
        const sortedDates = Object.keys(dailyLoads).sort()
        let pAcute = 0
        let pChronic = 0

        sortedDates.forEach((date, idx) => {
            const load = dailyLoads[date]
            if (idx === 0) {
                pAcute = load
                pChronic = load
            } else {
                pAcute = (load * lambdaAcute) + ((1 - lambdaAcute) * pAcute)
                pChronic = (load * lambdaChronic) + ((1 - lambdaChronic) * pChronic)
            }
        })

        const acwr = pChronic === 0 ? 0 : Number((pAcute / pChronic).toFixed(2))

        if (acwr > 1.5 || acwr < 0.8) {
            return {
                ...p,
                acwr,
                alertType: acwr > 1.5 ? 'red' : 'yellow'
            }
        }
        return null
    }).filter(Boolean) || []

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
        .eq('organization_id', organizationId)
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
            teamAcwrData={teamInternalStats}
            playersWithLoadAlerts={playersWithAlerts}
            injuryTypeCounts={injuryTypeCounts}
        />
    )
}
