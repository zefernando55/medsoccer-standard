'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Image from 'next/image'
import { Activity, Dumbbell, Calendar, Clock, TrendingUp, Zap, Gauge, Heart, Filter, ChevronRight, BarChart3, LineChart as LineChartIcon, Plus, User, Shield, MoveUp } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid, Line, LineChart, Legend, ReferenceArea, ReferenceLine, ComposedChart, Area } from 'recharts'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import { usePlan } from '@/hooks/usePlan'
import { Lock, FileUp } from 'lucide-react'
import WellnessCSVImport from '@/components/WellnessCSVImport'

export default function InternalLoadPage() {
    const { t, language } = useI18n()
    const searchParams = useSearchParams()
    const teamId = searchParams.get('teamId')
    const { organizationId, loading: orgLoading } = useCurrentOrganization()
    const { hasFeature, canAccess, plan } = usePlan()
    const supabase = createClient()
    const [period, setPeriod] = useState<'day' | 'week' | 'month'>('week')
    const [view, setView] = useState<'internal' | 'external'>('internal')
    const [showCSVImport, setShowCSVImport] = useState(false)
    const [playersData, setPlayersData] = useState<any[]>([])
    const [teamStats, setTeamStats] = useState<any[]>([])
    const [teamInternalStats, setTeamInternalStats] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
        if (!orgLoading && organizationId) {
            fetchLoadData()
        } else if (!orgLoading && !organizationId) {
            setLoading(false)
        }
    }, [period, organizationId, orgLoading, teamId])

    const fetchLoadData = async () => {
        if (!organizationId) return
        setLoading(true)
        const localeMap: Record<string, string> = { 'es': 'es-ES', 'en': 'en-GB', 'fr': 'fr-FR', 'ru': 'ru-RU' }
        const currentLocale = localeMap[language] || 'es-ES'

        const today = new Date()
        const sixtyDaysAgo = new Date(today)
        sixtyDaysAgo.setDate(today.getDate() - 60)
        const fetchStartDate = sixtyDaysAgo.toISOString().split('T')[0]

        const displayStartDate = new Date()
        if (period === 'day') displayStartDate.setDate(today.getDate() - 1)
        if (period === 'week') displayStartDate.setDate(today.getDate() - 7)
        if (period === 'month') displayStartDate.setDate(today.getDate() - 30)
        const displayStartDateStr = displayStartDate.toISOString().split('T')[0]

        // Players Query
        let playersQuery = supabase
            .from('players')
            .select('id, name, photo_url, position, player_teams!left(team_id)')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)

        if (teamId) {
            playersQuery = supabase
                .from('players')
                .select('id, name, photo_url, position, player_teams!inner(team_id)')
                .eq('organization_id', organizationId)
                .is('deleted_at', null)
                .eq('player_teams.team_id', teamId)
        }
        const { data: players } = await playersQuery.order('name')

        // Other tables
        let wellnessQuery = supabase.from('wellness_logs').select('*').eq('organization_id', organizationId).gte('log_date', fetchStartDate)
        let rpeQuery = supabase.from('rpe_logs').select('*').eq('organization_id', organizationId).gte('created_at', fetchStartDate)
        let sessionRpeQuery = supabase.from('sessions').select('player_id, rpe, duration_minutes, session_date').eq('organization_id', organizationId).gte('session_date', fetchStartDate).not('rpe', 'is', null)
        let gpsQuery = supabase.from('external_load').select('*').eq('organization_id', organizationId).gte('date', fetchStartDate)

        if (teamId) {
            wellnessQuery = wellnessQuery.eq('team_id', teamId)
            rpeQuery = rpeQuery.eq('team_id', teamId)
            sessionRpeQuery = sessionRpeQuery.eq('team_id', teamId)
            gpsQuery = gpsQuery.eq('team_id', teamId)
        }

        const { data: wellness } = await wellnessQuery
        const { data: rpeLogsData } = await rpeQuery
        const { data: sessionRpe } = await sessionRpeQuery
        const { data: gps } = await gpsQuery

        if (gps) {
            const daysMap: Record<string, any> = {}
            gps.forEach(entry => {
                const d = entry.date
                if (!daysMap[d]) daysMap[d] = { date: d, dist: 0, hsr: 0, acc: 0, dec: 0, count: 0 }
                daysMap[d].dist += Number(entry.total_distance || 0)
                daysMap[d].hsr += Number(entry.hsr_total || 0)
                daysMap[d].acc += Number(entry.accelerations || 0)
                daysMap[d].dec += Number(entry.decelerations || 0)
                daysMap[d].count++
            })
            const sortedStats = Object.values(daysMap).map((day: any) => ({
                ...day,
                avgDist: Math.round(day.dist / day.count),
                avgHsr: Math.round(day.hsr / day.count),
                avgAcc: Math.round(day.acc / day.count),
                avgDec: Math.round(day.dec / day.count),
                label: new Date(day.date).toLocaleDateString(currentLocale, { day: '2-digit', month: '2-digit' })
            })).sort((a: any, b: any) => a.date.localeCompare(b.date)).filter((d: any) => d.date >= displayStartDateStr)
            setTeamStats(sortedStats)
        }

        const getDateStr = (d: string | null) => d ? d.split('T')[0] : null

        const internalDaysMap: Record<string, { date: string, acute: number, chronic: number, wellness: number, count: number, wCount: number }> = {}
        const allDays = Array.from({ length: 30 }, (_, i) => {
            const d = new Date(today); d.setDate(today.getDate() - i); return d.toISOString().split('T')[0];
        }).reverse()

        allDays.forEach(dayStr => {
            const targetDate = new Date(dayStr)
            const acuteStart = new Date(targetDate); acuteStart.setDate(targetDate.getDate() - 7)
            const chronicStart = new Date(targetDate); chronicStart.setDate(targetDate.getDate() - 28)

            const acuteLogs = (sessionRpe || []).filter(s => { const d = getDateStr(s.session_date); return d && d >= acuteStart.toISOString().split('T')[0] && d <= dayStr })
            const chronicLogs = (sessionRpe || []).filter(s => { const d = getDateStr(s.session_date); return d && d >= chronicStart.toISOString().split('T')[0] && d <= dayStr })
            const dayWellness = (wellness || []).filter(w => w.log_date === dayStr)

            const acuteLoad = acuteLogs.reduce((acc, s) => acc + (Number(s.rpe || 0) * Number(s.duration_minutes || 0)), 0) / (players?.length || 1)
            const chronicLoad = (chronicLogs.reduce((acc, s) => acc + (Number(s.rpe || 0) * Number(s.duration_minutes || 0)), 0) / (players?.length || 1)) / 4
            const avgW = dayWellness.length > 0 ? dayWellness.reduce((acc, w) => {
                const sleep = Number(w.sleep_quality || w.sleep || 3)
                const stress = 6 - Number(w.stress_level || w.stress || 3)
                const fatigue = 6 - Number(w.fatigue_level || w.fatigue || 3)
                const pain = 6 - Number(w.pain_level || w.soreness || 3)
                const mood = Number(w.mood_level || 3)
                return acc + ((sleep + stress + fatigue + pain + mood) / 5)
            }, 0) / dayWellness.length : null

            internalDaysMap[dayStr] = {
                date: dayStr,
                acute: Math.round(acuteLoad),
                chronic: Math.round(chronicLoad),
                wellness: avgW || 0,
                count: (acuteLogs.length + chronicLogs.length),
                wCount: dayWellness.length
            }
        })

        const sortedInternal = Object.values(internalDaysMap).map(d => ({
            ...d,
            acwr: d.chronic > 0 ? (d.acute / d.chronic).toFixed(2) : 0,
            acuteLoad: d.acute,
            chronicLoad: d.chronic,
            avgWellness: d.wellness > 0 ? d.wellness.toFixed(1) : null,
            label: new Date(d.date).toLocaleDateString(currentLocale, { day: '2-digit', month: '2-digit' })
        })).filter(d => d.date >= displayStartDateStr)
        setTeamInternalStats(sortedInternal)

        const calculatedPlayers = (players || []).map(p => {
            const playerRpe = (sessionRpe || []).filter(s => s.player_id === p.id && getDateStr(s.session_date)! >= displayStartDateStr)
            const playerWellness = (wellness || []).filter(w => w.player_id === p.id && w.log_date >= displayStartDateStr)
            const playerGps = (gps || []).filter(g => g.player_id === p.id && g.date >= displayStartDateStr)

            const avgRpe = playerRpe.length > 0 ? (playerRpe.reduce((acc, s) => acc + Number(s.rpe || 0), 0) / playerRpe.length).toFixed(1) : '-'
            const totalLoad = playerRpe.reduce((acc, s) => acc + (Number(s.rpe || 0) * Number(s.duration_minutes || 0)), 0)
            const avgWellness = playerWellness.length > 0 ? (playerWellness.reduce((acc, w) => {
                const sleep = Number(w.sleep_quality || w.sleep || 3)
                const stress = 6 - Number(w.stress_level || w.stress || 3)
                const fatigue = 6 - Number(w.fatigue_level || w.fatigue || 3)
                const pain = 6 - Number(w.pain_level || w.soreness || 3)
                const mood = Number(w.mood_level || 3)
                return acc + ((sleep + stress + fatigue + pain + mood) / 5)
            }, 0) / playerWellness.length).toFixed(1) : '-'

            const avgDist = playerGps.length > 0 ? Math.round(playerGps.reduce((acc, g) => acc + Number(g.total_distance || 0), 0) / playerGps.length) : '-'
            const avgHsr = playerGps.length > 0 ? Math.round(playerGps.reduce((acc, g) => acc + Number(g.hsr_total || 0), 0) / playerGps.length) : '-'
            const maxSpeed = playerGps.length > 0 ? Math.max(...playerGps.map(g => Number(g.max_speed || 0))).toFixed(1) : '-'
            
            const avgDives = playerGps.length > 0 ? Math.round(playerGps.reduce((acc, g) => acc + Number(g.dive_count || 0), 0) / playerGps.length) : '-'
            const avgDiveLoad = playerGps.length > 0 ? Math.round(playerGps.reduce((acc, g) => acc + (Number(g.dive_load_left || 0) + Number(g.dive_load_right || 0) + Number(g.dive_load_center || 0)), 0) / playerGps.length) : '-'
            const avgTotalJumps = playerGps.length > 0 ? Math.round(playerGps.reduce((acc, g) => acc + Number(g.total_jumps || 0), 0) / playerGps.length) : '-'

            return {
                ...p,
                avgRpe,
                totalLoad: totalLoad > 1000 ? (totalLoad / 1000).toFixed(1) + 'k' : totalLoad,
                avgWellness,
                sessionCount: playerRpe.length,
                avgDist,
                avgHsr,
                maxSpeed,
                avgDives,
                avgDiveLoad,
                avgTotalJumps,
                gpsCount: playerGps.length
            }
        })

        setPlayersData(calculatedPlayers)
        setLoading(false)
    }

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6 animate-pulse">
                <div className="relative">
                    <div className="w-24 h-24 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                    <Activity className="absolute inset-0 m-auto w-10 h-10 text-primary animate-pulse" />
                </div>
                <p className="text-sm font-black text-muted-foreground uppercase tracking-[0.3em] italic opacity-40">{t('common.loading')}</p>
            </div>
        )
    }

    return (
        <div className="space-y-8 animate-fade-in pb-12">
            {/* Header */}
            <div className="flex flex-col lg:flex-row justify-between items-center gap-6 glass p-8 rounded-[2.5rem] shadow-xl border-white/20 dark:border-white/5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />

                <div className="relative z-10 flex flex-col items-center lg:items-start text-center lg:text-left">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-xl">
                            <Gauge className="text-primary w-6 h-6" />
                        </div>
                        <h1 className="text-3xl font-black text-foreground tracking-tight">{view === 'internal' ? t('load.title_internal') : t('load.title_external')}</h1>
                    </div>
                    <p className="text-muted-foreground text-sm font-medium mt-1 ml-11 opacity-80">
                        {view === 'internal' ? t('load.subtitle_internal') : t('load.subtitle_external')}
                    </p>
                </div>

                <div className="relative z-10 flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
                    {/* CSV Wellness/RPE Import (basic plan gets this instead of API) */}
                    {view === 'internal' && (
                        <button
                            onClick={() => setShowCSVImport(true)}
                            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/70 dark:bg-zinc-800/70 backdrop-blur-md border border-border text-foreground px-6 py-3.5 rounded-[1.5rem] transition-all shadow-sm hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-widest"
                        >
                            <FileUp className="w-4 h-4" />
                            {!hasFeature('external_load_api') && <Lock className="w-3 h-3 text-amber-400" />}
                            Importar CSV
                        </button>
                    )}

                    {view === 'external' && (
                        <Link
                            href="/import"
                            className="w-full sm:w-auto flex items-center justify-center gap-3 bg-primary hover:bg-primary/90 text-white px-8 py-4 rounded-[1.5rem] transition-all shadow-xl shadow-primary/20 hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-widest"
                        >
                            <Plus className="w-5 h-5" />
                            {t('load.import_external_load')}
                        </Link>
                    )}

                    <div className="bg-muted/30 p-1.5 rounded-[1.5rem] border border-border/50 shadow-inner flex shrink-0 w-full sm:w-auto">
                        <button
                            onClick={() => setView('internal')}
                            className={`flex-1 sm:flex-none px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${view === 'internal' ? 'bg-white dark:bg-zinc-800 text-primary shadow-xl scale-105' : 'text-muted-foreground opacity-60'}`}
                        >
                            {t('load.internal')}
                        </button>
                        {/* External Load tab — disabled in básico plan */}
                        {/* External Load tab — disabled for users without feature, superadmin can still access */}
                        {hasFeature('external_load') ? (
                            <button
                                onClick={() => setView('external')}
                                className={`flex-1 sm:flex-none px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${view === 'external' ? 'bg-white dark:bg-zinc-800 text-primary shadow-xl scale-105' : 'text-muted-foreground opacity-60'}`}
                            >
                                {t('load.external')}
                            </button>
                        ) : canAccess('external_load') ? (
                            // Superadmin: can click but sees indicator
                            <button
                                onClick={() => setView('external')}
                                className={`flex-1 sm:flex-none px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 flex items-center gap-1.5 ${view === 'external' ? 'bg-white dark:bg-zinc-800 text-primary shadow-xl scale-105' : 'text-muted-foreground opacity-60'}`}
                            >
                                <Lock className="w-3 h-3 text-amber-400" />
                                {t('load.external')}
                            </button>
                        ) : (
                            <div
                                title={t('plans.feature_locked').replace('{plan}', 'Avanzado')}
                                className="flex-1 sm:flex-none px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 text-muted-foreground opacity-30 cursor-not-allowed"
                            >
                                <Lock className="w-3 h-3" />
                                {t('load.external')}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Sub-Filters: Period */}
            <div className="flex justify-center">
                <div className="bg-muted/30 p-1.5 rounded-3xl border border-border/50 shadow-inner flex overflow-x-auto no-scrollbar max-w-full">
                    <div className="flex items-center gap-2 px-4 border-r border-border/50 mr-2 opacity-40">
                        <Calendar className="w-4 h-4" />
                        <span className="text-[10px] font-black uppercase tracking-widest">{t('common.period' as any) || "PERIODO"}</span>
                    </div>
                    {(['day', 'week', 'month'] as const).map(p => (
                        <button
                            key={p}
                            onClick={() => setPeriod(p)}
                            className={`px-8 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${period === p ? 'bg-white dark:bg-zinc-800 text-primary shadow-lg border border-primary/10' : 'text-muted-foreground hover:text-foreground opacity-60'}`}
                        >
                            {t(`load.${p}`)}
                        </button>
                    ))}
                </div>
            </div>

            {/* Team Average Charts - Only in External View */}
            {view === 'external' && (
                <>
                    {/* CSV-only banner for avanzado plan */}
                    {hasFeature('external_load') && !hasFeature('external_load_api') && (
                        <div className="flex items-center gap-3 px-5 py-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-amber-700 dark:text-amber-400">
                            <Lock className="w-4 h-4 shrink-0" />
                            <p className="text-xs font-bold">
                                <span className="font-black">{t('plans.advanced')}:</span> {t('load.csv_only_notice')}
                            </p>
                        </div>
                    )}
                </>
            )}
            {view === 'external' && teamStats.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Chart 1: Total Distance */}
                    <MetricChartCard
                        title={t('load.team_avg_distance')}
                        icon={Activity}
                        color="#10b981"
                        data={teamStats}
                        dataKey="avgDist"
                        unit="m"
                    />
                    {/* Chart 2: SAI (HSR) */}
                    <MetricChartCard
                        title={t('load.team_avg_hsr')}
                        icon={Zap}
                        color="#f59e0b"
                        data={teamStats}
                        dataKey="avgHsr"
                        unit="m"
                    />
                    {/* Chart 3: Acc/Dec */}
                    <div className="premium-card p-8 flex flex-col bg-card/60 backdrop-blur-md">
                        <h3 className="text-[10px] font-black text-muted-foreground mb-8 uppercase tracking-[0.25em] flex items-center gap-3 opacity-40 italic">
                            <TrendingUp className="w-4 h-4 text-blue-500" />
                            {t('load.team_avg_acc_dec')}
                        </h3>
                        <div className="h-56">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={teamStats} barGap={4}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
                                    <XAxis dataKey="label" tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} dy={10} />
                                    <YAxis tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                                    <Tooltip
                                        cursor={{ fill: 'hsl(var(--muted)/0.3)' }}
                                        content={({ active, payload, label }) => {
                                            if (active && payload && payload.length) {
                                                return (
                                                    <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl space-y-2">
                                                        <p className="text-[10px] font-black uppercase text-muted-foreground mb-1 tracking-widest">{label}</p>
                                                        {payload.map((entry: any, i: number) => (
                                                            <div key={i} className="flex items-center justify-between gap-6">
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.fill }} />
                                                                    <span className="text-[10px] font-black uppercase tracking-tight text-muted-foreground opacity-60">{entry.name}</span>
                                                                </div>
                                                                <span className="text-sm font-black" style={{ color: entry.fill }}>{entry.value}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )
                                            }
                                            return null
                                        }}
                                    />
                                    <Bar name={t('load.acc_label')} dataKey="avgAcc" fill="#10b981" radius={[4, 4, 1, 1]} barSize={10} />
                                    <Bar name={t('load.dec_label')} dataKey="avgDec" fill="#ef4444" radius={[4, 4, 1, 1]} barSize={10} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {/* Team Internal Charts - Only in Internal View */}
            {view === 'internal' && teamInternalStats.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Chart 1: ACWR Risk */}
                    <div className="premium-card p-8 bg-card/60 backdrop-blur-md border-red-500/10 shadow-red-500/5">
                        <h3 className="text-[10px] font-black text-red-500 mb-8 uppercase tracking-[0.25em] flex items-center gap-3 italic">
                            <Activity className="w-4 h-4 animate-bell" />
                            {t('load.team_acwr_risk')}
                        </h3>
                        <div className="h-56">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={teamInternalStats}>
                                    <defs>
                                        <linearGradient id="acwrGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#ef4444" stopOpacity={0.2} />
                                            <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
                                    <ReferenceArea y1={0.8} y2={1.3} fill="#10b981" fillOpacity={0.05} strokeOpacity={0} />
                                    <XAxis dataKey="label" tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} dy={10} />
                                    <YAxis domain={[0.4, 2.0]} tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                                    <Tooltip
                                        content={({ active, payload, label }) => {
                                            if (active && payload && payload.length) {
                                                return (
                                                    <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl">
                                                        <p className="text-[10px] font-black uppercase text-muted-foreground mb-2 tracking-widest">{label}</p>
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-3 h-3 rounded-full bg-red-500" />
                                                            <p className="text-xl font-black text-red-500">ACWR {payload[0].value}</p>
                                                        </div>
                                                        <p className="text-[8px] font-black uppercase tracking-widest text-muted-foreground opacity-40 mt-1 italic leading-none">{Number(payload[0].value) > 1.3 ? "RIESGO ELEVADO" : Number(payload[0].value) < 0.8 ? "RIESGO POR DESUSO" : "ZONA SEGURA"}</p>
                                                    </div>
                                                )
                                            }
                                            return null
                                        }}
                                    />
                                    <ReferenceLine y={1.5} stroke="#ef4444" strokeDasharray="5 5" strokeOpacity={0.3} />
                                    <ReferenceLine y={1.3} stroke="#10b981" strokeDasharray="5 5" strokeOpacity={0.3} />
                                    <ReferenceLine y={0.8} stroke="#10b981" strokeDasharray="5 5" strokeOpacity={0.3} />
                                    <Area type="monotone" dataKey="acwr" fill="url(#acwrGrad)" stroke="none" />
                                    <Line type="monotone" dataKey="acwr" stroke="#ef4444" strokeWidth={5} dot={{ r: 5, fill: '#ef4444', strokeWidth: 3, stroke: '#fff' }} animationDuration={2000} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Chart 2: Load Evolution */}
                    <div className="premium-card p-8 bg-card/60 backdrop-blur-md">
                        <h3 className="text-[10px] font-black text-muted-foreground mb-8 uppercase tracking-[0.25em] flex items-center gap-3 opacity-40 italic">
                            <TrendingUp className="w-4 h-4 text-blue-500" />
                            {t('load.team_load_evolution')}
                        </h3>
                        <div className="h-56">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={teamInternalStats}>
                                    <defs>
                                        <linearGradient id="acuteGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.2} />
                                            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
                                    <XAxis dataKey="label" tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} dy={10} />
                                    <YAxis tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                                    <Tooltip
                                        content={({ active, payload, label }) => {
                                            if (active && payload && payload.length) {
                                                return (
                                                    <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl space-y-3">
                                                        <p className="text-[10px] font-black uppercase text-muted-foreground mb-1 tracking-widest">{label}</p>
                                                        {payload.map((entry: any, i: number) => (
                                                            <div key={i} className="flex items-center justify-between gap-8">
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.stroke || entry.fill }} />
                                                                    <span className="text-[10px] font-black uppercase tracking-tight text-muted-foreground opacity-60 leading-none">{entry.name}</span>
                                                                </div>
                                                                <span className="text-sm font-black" style={{ color: entry.stroke || entry.fill }}>{entry.value}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )
                                            }
                                            return null
                                        }}
                                    />
                                    <Area name={t('load.acute_load')} dataKey="acuteLoad" fill="url(#acuteGrad)" stroke="none" />
                                    <Line name={t('load.acute_load')} type="monotone" dataKey="acuteLoad" stroke="#3b82f6" strokeWidth={4} dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }} />
                                    <Line name={t('load.chronic_load')} type="monotone" dataKey="chronicLoad" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="6 4" dot={false} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Chart 3: Wellness Trend */}
                    <MetricChartCard
                        title={t('load.team_wellness_trend')}
                        icon={Heart}
                        color="#10b981"
                        data={teamInternalStats}
                        dataKey="avgWellness"
                        unit=""
                        domain={[1, 5]}
                    />
                </div>
            )}

            {/* Players Grid Section */}
            <div className="space-y-6">
                <div className="flex items-center gap-3 px-2">
                    <User className="w-5 h-5 text-primary opacity-50" />
                    <h2 className="text-sm font-black text-foreground uppercase tracking-[0.2em] opacity-80">{t('load.player_sessions' as any)}</h2>
                    <div className="h-px flex-1 bg-gradient-to-r from-border/50 to-transparent" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-8">
                    {playersData.map(player => (
                        <Link
                            href={view === 'internal' ? `/load/internal/${player.id}` : `/load/player/${player.id}`}
                            key={player.id}
                            className="premium-card p-0 overflow-hidden flex flex-col bg-card/60 backdrop-blur-md border-white/10 dark:border-white/5 group shadow-lg hover:shadow-2xl transition-all duration-500 hover:-translate-y-2"
                        >
                            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-700" />

                            <div className="p-8 pb-6 flex items-center gap-5 shrink-0 relative z-10">
                                <div className="w-20 h-20 rounded-full bg-muted border-4 border-white dark:border-zinc-800 shadow-xl overflow-hidden relative group-hover:scale-110 transition-transform duration-500">
                                    {player.photo_url ? (
                                        <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-3xl font-black text-muted-foreground opacity-30">{player.name.charAt(0)}</div>
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-black text-xl text-foreground tracking-tight group-hover:text-primary transition-colors duration-300 truncate leading-tight uppercase tracking-tight">{player.name.split(' ')[0]}</h3>
                                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] opacity-40 italic leading-none block mt-1">{player.position}</span>
                                </div>
                            </div>

                            <div className="px-8 flex-1 grid grid-cols-3 gap-3 relative z-10 h-full content-center">
                                {view === 'internal' ? (
                                    <>
                                        <MiniMetricBox icon={Activity} value={player.avgWellness} label={t('load.wellness')} color="blue" />
                                        <MiniMetricBox icon={Dumbbell} value={player.avgRpe} label={t('load.rpe_avg')} color="purple" />
                                        <MiniMetricBox icon={TrendingUp} value={player.totalLoad} label={t('load.load_units')} color="amber" />
                                    </>
                                ) : (player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? (
                                    <>
                                        <MiniMetricBox icon={Shield} value={player.avgDives} label={t('load.dive_count') || 'Dives'} color="blue" />
                                        <MiniMetricBox icon={Activity} value={player.avgDiveLoad} label="D. Load" color="orange" />
                                        <MiniMetricBox icon={MoveUp} value={player.avgTotalJumps} label={t('load.total_jumps') || 'Jumps'} color="emerald" />
                                    </>
                                ) : (
                                    <>
                                        <MiniMetricBox icon={Activity} value={player.avgDist} label={t('load.distance_m')} color="emerald" />
                                        <MiniMetricBox icon={Zap} value={player.avgHsr} label={t('load.hsr_m')} color="orange" />
                                        <MiniMetricBox icon={Gauge} value={player.maxSpeed} label={t('load.vmax')} color="red" />
                                    </>
                                )}
                            </div>

                            <div className="px-8 py-5 mt-6 border-t border-white/10 dark:border-white/5 flex justify-between items-center bg-muted/20 backdrop-blur-xl relative z-10">
                                <span className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.1em] text-muted-foreground opacity-50 italic">
                                    <Clock className="w-3.5 h-3.5" />
                                    {view === 'internal' ? `${player.sessionCount} ${t('load.sessions').toUpperCase()}` : `${player.gpsCount} ${t('load.records').toUpperCase()}`}
                                </span>
                                <div className="flex items-center gap-1.5 text-primary">
                                    <span className="text-[10px] font-black uppercase tracking-widest leading-none">DETALLE</span>
                                    <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>

            {playersData.length === 0 && !loading && (
                <div className="flex flex-col items-center justify-center py-32 text-center">
                    <div className="p-8 bg-muted/20 rounded-full mb-8 relative">
                        <LineChartIcon className="w-16 h-16 text-muted-foreground opacity-20" />
                        <Activity className="absolute inset-0 m-auto w-8 h-8 text-primary opacity-30 animate-pulse" />
                    </div>
                    <p className="text-xl font-black uppercase tracking-widest text-muted-foreground opacity-30 italic">{t('load.no_data_period')}</p>
                </div>
            )}

            {/* CSV Wellness/RPE Import Modal */}
            {showCSVImport && (
                <WellnessCSVImport
                    onClose={() => setShowCSVImport(false)}
                    onSuccess={() => {
                        setShowCSVImport(false)
                        window.location.reload()
                    }}
                />
            )}
        </div>
    )
}

function MiniMetricBox({ icon: Icon, value, label, color }: any) {
    const colorMap: any = {
        blue: 'text-blue-500 bg-blue-500/10 border-blue-500/20 shadow-blue-500/5',
        purple: 'text-purple-500 bg-purple-500/10 border-purple-500/20 shadow-purple-500/5',
        amber: 'text-amber-500 bg-amber-500/10 border-amber-500/20 shadow-amber-500/5',
        emerald: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20 shadow-emerald-500/5',
        orange: 'text-orange-500 bg-orange-500/10 border-orange-500/20 shadow-orange-500/5',
        red: 'text-red-500 bg-red-500/10 border-red-500/20 shadow-red-500/5',
    }

    return (
        <div className={`p-3.5 rounded-[1.25rem] border shadow-sm transition-all duration-300 group-hover:scale-105 ${colorMap[color]}`}>
            <Icon className="w-4 h-4 mb-2 opacity-60 mx-auto" strokeWidth={2.5} />
            <p className="text-xl font-black tracking-tighter text-foreground mb-0.5 text-center leading-none">{value === '-' ? 'N/A' : value}</p>
            <p className="text-[8px] font-black uppercase tracking-[0.1em] opacity-60 text-center leading-none italic">{label}</p>
        </div>
    )
}

function MetricChartCard({ title, icon: Icon, color, data, dataKey, unit, domain }: any) {
    return (
        <div className="premium-card p-8 flex flex-col bg-card/60 backdrop-blur-md">
            <h3 className="text-[10px] font-black text-muted-foreground mb-8 uppercase tracking-[0.25em] flex items-center gap-3 opacity-40 italic">
                <Icon className="w-4 h-4" style={{ color }} />
                {title}
            </h3>
            <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={data}>
                        <defs>
                            <linearGradient id={`grad-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={color} stopOpacity={0.2} />
                                <stop offset="100%" stopColor={color} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
                        <XAxis dataKey="label" tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} dy={10} />
                        <YAxis domain={domain || ['auto', 'auto']} tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                        <Tooltip
                            content={({ active, payload, label }) => {
                                if (active && payload && payload.length) {
                                    return (
                                        <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl">
                                            <p className="text-[10px] font-black uppercase text-muted-foreground mb-1 tracking-widest">{label}</p>
                                            <div className="flex items-center gap-3">
                                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                                                <p className="text-xl font-black" style={{ color }}>{payload[0].value} {unit}</p>
                                            </div>
                                        </div>
                                    )
                                }
                                return null
                            }}
                        />
                        <Area type="monotone" dataKey={dataKey} fill={`url(#grad-${dataKey})`} stroke="none" />
                        <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={5} dot={{ r: 5, fill: color, strokeWidth: 3, stroke: '#fff' }} connectNulls={true} animationDuration={2000} />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
        </div>
    )
}
