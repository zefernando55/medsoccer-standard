'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import Image from 'next/image'
import { Activity, Dumbbell, Calendar, Clock, TrendingUp, Zap, Gauge, Heart } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid, Line, LineChart, Legend, ReferenceArea, ReferenceLine, ComposedChart } from 'recharts'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

export default function InternalLoadPage() {
    const { t, language } = useI18n()
    const { organizationId, loading: orgLoading } = useCurrentOrganization()
    const supabase = createClient()
    const [period, setPeriod] = useState<'day' | 'week' | 'month'>('week')
    const [view, setView] = useState<'internal' | 'external'>('internal')
    const [playersData, setPlayersData] = useState<any[]>([])
    const [teamStats, setTeamStats] = useState<any[]>([])
    const [teamInternalStats, setTeamInternalStats] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (!orgLoading && organizationId) {
            fetchLoadData()
        } else if (!orgLoading && !organizationId) {
            setLoading(false)
        }
    }, [period, organizationId, orgLoading])

    const fetchLoadData = async () => {
        if (!organizationId) return
        setLoading(true)
        const localeMap: Record<string, string> = { 'es': 'es-ES', 'en': 'en-GB', 'fr': 'fr-FR', 'ru': 'ru-RU' }
        const currentLocale = localeMap[language] || 'es-ES'

        // Date Logic
        const today = new Date()
        const sixtyDaysAgo = new Date(today)
        sixtyDaysAgo.setDate(today.getDate() - 60)
        const fetchStartDate = sixtyDaysAgo.toISOString().split('T')[0]

        const displayStartDate = new Date()
        if (period === 'day') displayStartDate.setDate(today.getDate() - 1)
        if (period === 'week') displayStartDate.setDate(today.getDate() - 7)
        if (period === 'month') displayStartDate.setDate(today.getDate() - 30)
        const displayStartDateStr = displayStartDate.toISOString().split('T')[0]

        // 1. Fetch Players
        const { data: players } = await supabase.from('players').select('id, name, photo_url, position').eq('organization_id', organizationId).is('deleted_at', null).order('name')

        // 2. Fetch Wellness Logs
        const { data: wellness } = await supabase.from('wellness_logs')
            .select('*')
            .eq('organization_id', organizationId)
            .gte('log_date', fetchStartDate)

        // 3. Fetch RPE Logs
        const { data: rpeLogsData } = await supabase.from('rpe_logs')
            .select('*')
            .eq('organization_id', organizationId)
            .gte('created_at', fetchStartDate)

        // 4. Fetch Sessions
        const { data: sessionRpe } = await supabase.from('sessions')
            .select('player_id, rpe, duration_minutes, session_date')
            .eq('organization_id', organizationId)
            .gte('session_date', fetchStartDate)
            .not('rpe', 'is', null)

        // 5. Fetch GPS
        const { data: gps } = await supabase.from('external_load')
            .select('*')
            .eq('organization_id', organizationId)
            .gte('date', fetchStartDate)

        // 6. Calculate Team Stats (GPS)
        if (gps) {
            const daysMap: Record<string, any> = {}
            gps.forEach(entry => {
                const d = entry.date
                if (!daysMap[d]) {
                    daysMap[d] = { date: d, dist: 0, hsr: 0, acc: 0, dec: 0, count: 0 }
                }
                daysMap[d].dist += Number(entry.total_distance || 0)
                daysMap[d].hsr += Number(entry.hsr_total || 0)
                daysMap[d].acc += Number(entry.accelerations || 0)
                daysMap[d].dec += Number(entry.decelerations || 0)
                daysMap[d].count++
            })

            const sortedStats = Object.values(daysMap)
                .map((day: any) => ({
                    ...day,
                    avgDist: Math.round(day.dist / day.count),
                    avgHsr: Math.round(day.hsr / day.count),
                    avgAcc: Math.round(day.acc / day.count),
                    avgDec: Math.round(day.dec / day.count),
                    label: new Date(day.date).toLocaleDateString(currentLocale, { day: '2-digit', month: '2-digit' })
                }))
                .sort((a, b) => a.date.localeCompare(b.date))

            setTeamStats(sortedStats)
        }

        // 7. Calculate Internal Team Stats
        if (wellness || rpeLogsData || sessionRpe) {
            // Helper to get unified date string YYYY-MM-DD
            const getDateStr = (d: string | null) => {
                if (!d) return null
                return d.split('T')[0]
            }

            // 1. Organize data by Date -> Player (to handle multiple sessions/logs per player per day)
            const dailyPlayerStats: Record<string, Record<string, { load: number, wellness: number, wellnessCount: number }>> = {}

            // Process RPE Logs
            rpeLogsData?.forEach(log => {
                const date = getDateStr(log.created_at)
                if (!date || !log.player_id) return
                if (!dailyPlayerStats[date]) dailyPlayerStats[date] = {}
                if (!dailyPlayerStats[date][log.player_id]) dailyPlayerStats[date][log.player_id] = { load: 0, wellness: 0, wellnessCount: 0 }

                // Add load
                const duration = log.session_duration || 90
                dailyPlayerStats[date][log.player_id].load += (log.rpe_value * duration)
            })

            // Process Session RPE
            sessionRpe?.forEach(sess => {
                const date = getDateStr(sess.session_date)
                if (!date || !sess.player_id) return
                if (!dailyPlayerStats[date]) dailyPlayerStats[date] = {}
                if (!dailyPlayerStats[date][sess.player_id]) dailyPlayerStats[date][sess.player_id] = { load: 0, wellness: 0, wellnessCount: 0 }

                const duration = sess.duration_minutes || 90
                dailyPlayerStats[date][sess.player_id].load += (sess.rpe * duration)
            })

            // Process Wellness
            wellness?.forEach(w => {
                const date = getDateStr(w.log_date)
                if (!date || !w.player_id) return
                if (!dailyPlayerStats[date]) dailyPlayerStats[date] = {}
                if (!dailyPlayerStats[date][w.player_id]) dailyPlayerStats[date][w.player_id] = { load: 0, wellness: 0, wellnessCount: 0 }

                // Calculate single wellness score (0-100 or 1-10 depending on scale, keeping 1-10 as per previous logic logic)
                // Previous logic was: (sleep + (6-stress) + (6-fatigue) + (6-pain)) / 4
                // This results in a 1-5 scale roughly (since max is 5+1+1+1 / 4 = 2? No wait.)
                // Default inputs are usually 1-5.
                // Let's stick to the previous formula to prevent breaking scale:
                const score = ((w.sleep_quality + (6 - w.stress_level) + (6 - w.fatigue_level) + (6 - w.pain_level)) / 4)

                // Average wellness if multiple logs per day for same player? Usually 1.
                // We accumulate to average later if needed, but usually just one.
                dailyPlayerStats[date][w.player_id].wellness += score
                dailyPlayerStats[date][w.player_id].wellnessCount += 1
            })

            // 2. Aggregate to Team Level per Day
            const allDates = Object.keys(dailyPlayerStats).sort()
            const internalStats: any[] = []

            // We need a continuous timeline for EWMA, so we might need to fill gaps if we want perfect ACWR, 
            // but for now let's just process the days we have data for, OR better: use the 'allDates' sorted.
            // ACWR needs history. The fetch query (step 3, 4, 5) filtered by `dateStr` which depends on `period`.
            // If period is 'day', we only fetched 1 day of data. ACWR will be 0/0.
            // To fix ACWR in 'day' view, we would need to fetch more history. 
            // Assuming the fetch gets what we asked for, we calculate with what we have.

            // EWMA State
            let acuteEWMA = 0
            let chronicEWMA = 0
            const lambdaAcute = 0.25
            const lambdaChronic = 0.07

            // Generate continuous timeline for the last 60 days to stabilize ACWR
            const timelineDates: string[] = []
            for (let i = 60; i >= 0; i--) {
                const d = new Date(today)
                d.setDate(today.getDate() - i)
                timelineDates.push(d.toISOString().split('T')[0])
            }

            // Loop through timeline
            timelineDates.forEach((date, index) => {
                const playersOnDay = dailyPlayerStats[date] || {}
                const playerIds = Object.keys(playersOnDay)

                let totalDayLoad = 0
                let totalDayWellness = 0
                let activeLoadPlayers = 0
                let activeWellnessPlayers = 0

                playerIds.forEach(pid => {
                    const pStats = playersOnDay[pid]
                    if (pStats.load > 0) {
                        totalDayLoad += pStats.load
                        activeLoadPlayers++
                    }
                    if (pStats.wellnessCount > 0) {
                        totalDayWellness += (pStats.wellness / pStats.wellnessCount)
                        activeWellnessPlayers++
                    }
                })

                const avgDayLoad = activeLoadPlayers > 0 ? Math.round(totalDayLoad / activeLoadPlayers) : 0
                const avgDayWellness = activeWellnessPlayers > 0 ? Number((totalDayWellness / activeWellnessPlayers).toFixed(1)) : null

                if (index === 0) {
                    acuteEWMA = avgDayLoad
                    chronicEWMA = avgDayLoad
                } else {
                    acuteEWMA = (avgDayLoad * lambdaAcute) + ((1 - lambdaAcute) * acuteEWMA)
                    chronicEWMA = (avgDayLoad * lambdaChronic) + ((1 - lambdaChronic) * chronicEWMA)
                }

                const acwr = chronicEWMA <= 1 ? 0 : Number((acuteEWMA / chronicEWMA).toFixed(2))

                const label = new Date(date).toLocaleDateString(currentLocale, { day: '2-digit', month: '2-digit' })

                // Only push to stats if within display period
                if (date >= displayStartDateStr) {
                    internalStats.push({
                        date,
                        label,
                        avgLoad: avgDayLoad,
                        avgWellness: avgDayWellness,
                        acuteLoad: Math.round(acuteEWMA),
                        chronicLoad: Math.round(chronicEWMA),
                        acwr
                    })
                }
            })

            // Filter for display based on selected range (though data was fetched based on range already)
            // But we might want to ensure we don't show pre-fetch buffer if we added one (we didn't).
            setTeamInternalStats(internalStats)
        }

        // 8. Aggregate Player Data
        const aggregated = players?.map(p => {
            const pWellness = wellness?.filter(w => w.player_id === p.id) || []
            const pRpeLogs = (rpeLogsData as any[])?.filter(r => r.player_id === p.id) || []
            const pSessionRpe = (sessionRpe as any[])?.filter(s => s.player_id === p.id) || []

            // Calcs
            const avgWellness = pWellness.length > 0
                ? Math.round((pWellness.reduce((acc, curr) =>
                    acc + ((curr.sleep_quality + (6 - curr.stress_level) + (6 - curr.fatigue_level) + (6 - curr.pain_level) + (curr.mood_level || 3)) / 5)
                    , 0) / pWellness.length) / 5 * 100)
                : '-'

            // Combine all RPE sources
            const allRpeVales = [
                ...pRpeLogs.map(r => ({ rpe: r.rpe_value, duration: r.session_duration || 90 })),
                ...pSessionRpe.map(s => ({ rpe: s.rpe, duration: s.duration_minutes || 90 }))
            ]

            const totalLoad = allRpeVales.reduce((acc, curr) => acc + (curr.rpe * curr.duration), 0)
            const avgRpe = allRpeVales.length > 0 ? (allRpeVales.reduce((acc, c) => acc + c.rpe, 0) / allRpeVales.length).toFixed(1) : '-'

            // GPS Calcs
            const pGps = (gps as any[])?.filter(g => g.player_id === p.id) || []
            const avgDist = pGps.length > 0 ? (pGps.reduce((acc, c) => acc + Number(c.total_distance), 0) / pGps.length).toFixed(0) : '-'
            const avgHsr = pGps.length > 0 ? (pGps.reduce((acc, c) => acc + Number(c.hsr_total), 0) / pGps.length).toFixed(0) : '-'
            const maxSpeed = pGps.length > 0 ? Math.max(...pGps.map(g => Number(g.max_speed))).toFixed(1) : '-'

            return {
                ...p,
                avgWellness,
                totalLoad,
                avgRpe,
                avgDist,
                avgHsr,
                maxSpeed,
                sessionCount: allRpeVales.length,
                gpsCount: pGps.length,
                logs: allRpeVales
            }
        })

        setPlayersData(aggregated || [])
        setLoading(false)
    }

    return (
        <div className="space-y-6 pb-20">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-card p-6 rounded-2xl shadow-sm border border-border">
                <div>
                    <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                        <TrendingUp className="text-primary" />
                        {view === 'internal' ? t('load.title_internal') : t('load.title_external')}
                    </h1>
                    <p className="text-muted-foreground text-sm">
                        {view === 'internal' ? t('load.subtitle_internal') : t('load.subtitle_external')}
                    </p>
                </div>

                <div className="flex flex-col md:flex-row gap-4 items-center">
                    {/* Botón Añadir Carga - Solo visible en vista GPS */}
                    {view === 'external' && (
                        <Link
                            href="/import"
                            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl transition-all shadow-lg hover:shadow-xl hover:scale-105 font-semibold whitespace-nowrap"
                        >
                            <Activity className="w-5 h-5" />
                            {t('load.import_external_load')}
                        </Link>
                    )}

                    <div className="flex bg-muted p-1 rounded-xl">
                        <button onClick={() => setView('internal')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${view === 'internal' ? 'bg-white text-blue-600 shadow-md border border-blue-600' : 'text-muted-foreground'}`}>{t('load.internal')}</button>
                        <button onClick={() => setView('external')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${view === 'external' ? 'bg-white text-blue-600 shadow-md border border-blue-600' : 'text-muted-foreground'}`}>{t('load.external')}</button>
                    </div>
                    {(['day', 'week', 'month'] as const).map(p => (
                        <button
                            key={p}
                            onClick={() => setPeriod(p)}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${period === p ? 'bg-blue-600 text-white shadow-md' : 'text-muted-foreground hover:text-foreground'}`}
                        >
                            {t(`load.${p}`)}
                        </button>
                    ))}
                </div>
            </div>

            {/* Team Average Charts - Only in External View */}
            {view === 'external' && teamStats.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
                    {/* Chart 1: Total Distance */}
                    <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                        <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                            <Activity className="w-4 h-4 text-emerald-500" />
                            {t('load.team_avg_distance')}
                        </h3>
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={teamStats}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                    <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                    <Line name={t('load.total_distance')} type="monotone" dataKey="avgDist" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Chart 2: SAI (HSR) */}
                    <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                        <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                            <Zap className="w-4 h-4 text-orange-500" />
                            {t('load.team_avg_hsr')}
                        </h3>
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={teamStats}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                    <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                    <Line name={t('load.hsr_section')} type="monotone" dataKey="avgHsr" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4, fill: '#f59e0b' }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Chart 3: Acc/Dec */}
                    <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                        <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-blue-500" />
                            {t('load.team_avg_acc_dec')}
                        </h3>
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={teamStats}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                    <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                    <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                                    <Bar name={t('load.acc_label')} dataKey="avgAcc" fill="#10b981" radius={[4, 4, 0, 0]} />
                                    <Bar name={t('load.dec_label')} dataKey="avgDec" fill="#ef4444" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {/* Team Internal Charts - Only in Internal View */}
            {view === 'internal' && teamInternalStats.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
                    {/* Chart 1: ACWR Risk */}
                    <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                        <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                            <Activity className="w-4 h-4 text-red-500" />
                            {t('load.team_acwr_risk')}
                        </h3>
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={teamInternalStats}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />



                                    {/* Zones Background */}
                                    <ReferenceArea y1={0.8} y2={1.3} fill="#10b981" fillOpacity={0.25} strokeOpacity={0} /> {/* Green Zone - Safe */}
                                    <ReferenceArea y1={1.5} y2={2.5} fill="#ef4444" fillOpacity={0.15} strokeOpacity={0} /> {/* Red Zone - Risk */}

                                    <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <YAxis domain={[0, 2.5]} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />

                                    <ReferenceLine y={1.5} stroke="#ef4444" strokeDasharray="3 3" strokeOpacity={0.5} />
                                    <ReferenceLine y={0.8} stroke="#10b981" strokeDasharray="3 3" strokeOpacity={0.5} />
                                    <ReferenceLine y={1.3} stroke="#10b981" strokeDasharray="3 3" strokeOpacity={0.5} />

                                    <Line name={t('load.acwr_ratio')} type="monotone" dataKey="acwr" stroke="#ef4444" strokeWidth={3} dot={{ r: 4, fill: '#ef4444' }} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Chart 2: Load Evolution */}
                    <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                        <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-blue-500" />
                            {t('load.team_load_evolution')}
                        </h3>
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={teamInternalStats}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                    <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                    <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                                    <Line name={t('load.acute_load')} type="monotone" dataKey="acuteLoad" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, fill: '#3b82f6' }} />
                                    <Line name={t('load.chronic_load')} type="monotone" dataKey="chronicLoad" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Chart 3: Wellness Trend */}
                    <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                        <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                            <Heart className="w-4 h-4 text-emerald-500" />
                            {t('load.team_wellness_trend')}
                        </h3>
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={teamInternalStats}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                    <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <YAxis domain={[1, 5]} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                    <Line name={t('load.wellness')} type="monotone" dataKey="avgWellness" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} connectNulls={true} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {/* Players Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {playersData.map(player => (
                    <Link
                        href={view === 'internal' ? `/load/internal/${player.id}` : `/load/player/${player.id}`}
                        key={player.id}
                        className="card group hover:border-primary/30 transition-all hover:-translate-y-1 duration-300"
                    >
                        <div className="flex items-center gap-4 mb-4">
                            <div className="w-16 h-16 rounded-full bg-muted overflow-hidden relative shadow-md">
                                {player.photo_url ? (
                                    <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                                ) : (
                                    <div className="flex items-center justify-center h-full text-xl font-bold text-muted-foreground">
                                        {player.name.charAt(0)}
                                    </div>
                                )}
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-foreground group-hover:text-primary transition-colors">{player.name}</h3>
                                <p className="text-xs text-muted-foreground font-medium bg-muted px-2 py-0.5 rounded-full inline-block">{player.position}</p>
                            </div>
                        </div>

                        {/* Metrics Grid */}
                        <div className="grid grid-cols-3 gap-3">
                            {view === 'internal' ? (
                                <>
                                    {/* Wellness Box */}
                                    <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100 text-center">
                                        <Activity className="w-4 h-4 text-blue-500 mx-auto mb-1" />
                                        <p className="text-2xl font-black text-text-primary">{player.avgWellness}</p>
                                        <p className="text-[10px] uppercase font-bold text-blue-400">{t('load.wellness')}</p>
                                    </div>

                                    {/* RPE Avg Box */}
                                    <div className="bg-purple-50/50 p-3 rounded-xl border border-purple-100 text-center">
                                        <Dumbbell className="w-4 h-4 text-purple-500 mx-auto mb-1" />
                                        <p className="text-2xl font-black text-text-primary">{player.avgRpe}</p>
                                        <p className="text-[10px] uppercase font-bold text-purple-400">{t('load.rpe_avg')}</p>
                                    </div>

                                    {/* Load Box */}
                                    <div className="bg-amber-50/50 p-3 rounded-xl border border-amber-100 text-center">
                                        <TrendingUp className="w-4 h-4 text-amber-500 mx-auto mb-1" />
                                        <p className="text-xl font-black text-text-primary truncate" title={player.totalLoad}>{player.totalLoad}</p>
                                        <p className="text-[10px] uppercase font-bold text-amber-400">{t('load.load_units')}</p>
                                    </div>
                                </>
                            ) : (
                                <>
                                    {/* Distance Box */}
                                    <div className="bg-emerald-50/50 p-3 rounded-xl border border-emerald-100 text-center">
                                        <Activity className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
                                        <p className="text-2xl font-black text-text-primary">{player.avgDist}</p>
                                        <p className="text-[10px] uppercase font-bold text-emerald-400">{t('load.distance_m')}</p>
                                    </div>

                                    {/* HSR Box */}
                                    <div className="bg-orange-50/50 p-3 rounded-xl border border-orange-100 text-center">
                                        <Zap className="w-4 h-4 text-orange-500 mx-auto mb-1" />
                                        <p className="text-2xl font-black text-text-primary">{player.avgHsr}</p>
                                        <p className="text-[10px] uppercase font-bold text-orange-400">{t('load.hsr_m')}</p>
                                    </div>

                                    {/* Vmax Box */}
                                    <div className="bg-red-50/50 p-3 rounded-xl border border-red-100 text-center">
                                        <Gauge className="w-4 h-4 text-red-500 mx-auto mb-1" />
                                        <p className="text-xl font-black text-text-primary">{player.maxSpeed}</p>
                                        <p className="text-[10px] uppercase font-bold text-red-400">{t('load.vmax')}</p>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Mini load bar or visual */}
                        <div className="mt-4 pt-4 border-t border-gray-50 flex justify-between items-center text-xs text-text-secondary">
                            <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {view === 'internal' ? `${player.sessionCount} ${t('load.sessions')}` : `${player.gpsCount} ${t('load.records')}`}
                            </span>
                            <span className="text-primary font-medium group-hover:underline">{t('load.view_details')} &rarr;</span>
                        </div>
                    </Link>
                ))}
            </div>

            {playersData.length === 0 && !loading && (
                <div className="text-center py-20 text-gray-400">
                    {t('load.no_data_period')}
                </div>
            )}
        </div>
    )
}
