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
        let startDate = new Date()

        if (period === 'day') startDate = today
        if (period === 'week') startDate.setDate(today.getDate() - 7)
        if (period === 'month') startDate.setDate(today.getDate() - 30)

        const dateStr = startDate.toISOString().split('T')[0]

        // 1. Fetch Players
        const { data: players } = await supabase.from('players').select('id, name, photo_url, position').eq('organization_id', organizationId).is('deleted_at', null).order('name')

        // 2. Fetch Wellness Logs
        const { data: wellness } = await supabase.from('wellness_logs')
            .select('*')
            .eq('organization_id', organizationId)
            .gte('log_date', dateStr)

        // 3. Fetch RPE Logs
        const { data: rpeLogsData } = await supabase.from('rpe_logs')
            .select('*')
            .eq('organization_id', organizationId)
            .gte('created_at', dateStr)

        // 4. Fetch Sessions
        const { data: sessionRpe } = await supabase.from('sessions')
            .select('player_id, rpe, duration_minutes, session_date')
            .eq('organization_id', organizationId)
            .gte('session_date', dateStr)
            .not('rpe', 'is', null)

        // 5. Fetch GPS
        const { data: gps } = await supabase.from('external_load')
            .select('*')
            .eq('organization_id', organizationId)
            .gte('date', dateStr)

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
            const internalMap: Record<string, any> = {}

            const allInternalDates = new Set([
                ...(wellness?.map(w => w.log_date) || []),
                ...(rpeLogsData?.map(r => r.created_at.split('T')[0]) || []),
                ...(sessionRpe?.map(s => s.session_date) || [])
            ])

            allInternalDates.forEach(date => {
                if (!date) return
                if (!internalMap[date]) {
                    internalMap[date] = { date, load: 0, wellness: 0, loadCount: 0, wellnessCount: 0 }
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

                const dayWellness = wellness?.filter(w => w.log_date === date) || []
                dayWellness.forEach(w => {
                    internalMap[date].wellness += ((w.sleep_quality + (6 - w.stress_level) + (6 - w.fatigue_level) + (6 - w.pain_level)) / 4)
                    internalMap[date].wellnessCount++
                })
            })

            const sortedInternalDates = Array.from(allInternalDates).sort()
            const internalStats: any[] = []

            let acuteEWMA = 0
            let chronicEWMA = 0
            const lambdaAcute = 2 / (7 + 1)
            const lambdaChronic = 2 / (28 + 1)

            sortedInternalDates.forEach((date, i) => {
                const day = internalMap[date]
                const avgDayLoad = day.loadCount > 0 ? day.load / day.loadCount : 0
                const avgDayWellness = day.wellnessCount > 0 ? (day.wellness / day.wellnessCount) : 0

                if (i === 0) {
                    acuteEWMA = avgDayLoad
                    chronicEWMA = avgDayLoad
                } else {
                    acuteEWMA = (avgDayLoad * lambdaAcute) + ((1 - lambdaAcute) * acuteEWMA)
                    chronicEWMA = (avgDayLoad * lambdaChronic) + ((1 - lambdaChronic) * chronicEWMA)
                }

                const acwr = chronicEWMA === 0 ? 0 : Number((acuteEWMA / chronicEWMA).toFixed(2))
                const dateStr = new Date(date).toISOString().split('T')[0]

                internalStats.push({
                    date: dateStr,
                    label: new Date(date).toLocaleDateString(currentLocale, { day: '2-digit', month: '2-digit' }),
                    avgLoad: Math.round(avgDayLoad),
                    avgWellness: Number(avgDayWellness.toFixed(1)),
                    acuteLoad: Math.round(acuteEWMA),
                    chronicLoad: Math.round(chronicEWMA),
                    acwr
                })
            })

            setTeamInternalStats(internalStats.filter(s => s.date >= dateStr))
        }

        // 8. Aggregate Player Data
        const aggregated = players?.map(p => {
            const pWellness = wellness?.filter(w => w.player_id === p.id) || []
            const pRpeLogs = (rpeLogsData as any[])?.filter(r => r.player_id === p.id) || []
            const pSessionRpe = (sessionRpe as any[])?.filter(s => s.player_id === p.id) || []

            // Calcs
            const avgWellness = pWellness.length > 0
                ? (pWellness.reduce((acc, curr) =>
                    acc + ((curr.sleep_quality + (6 - curr.stress_level) + (6 - curr.fatigue_level) + (6 - curr.pain_level)) / 4)
                    , 0) / pWellness.length).toFixed(1)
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
                                    <Line name={t('load.wellness')} type="monotone" dataKey="avgWellness" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} />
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
