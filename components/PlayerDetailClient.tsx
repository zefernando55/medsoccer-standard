'use client'

import { useState, useMemo, useEffect } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import Image from 'next/image'
import { getPermissions } from '@/lib/permissions'
import { getThumbnailUrl } from '@/lib/utils/media'
import { Activity, Stethoscope, Dumbbell, Calendar, Clock, AlertTriangle, ArrowRight, User, TrendingUp, TrendingDown, ShieldCheck, Heart, Upload, AlertCircle, Gauge } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

interface PlayerDetailClientProps {
    injuries: any[]
    treatments: any[]
    sessions: any[]
    wellnessLogs: any[]
    rpeLogs: any[]
    externalLoad: any[]
    valdTests: any[]
    consultations?: any[]
    userRole?: string
    currentUserId?: string
    playerUserId?: string
}


import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, LineChart, Line, Legend } from 'recharts'

export default function PlayerDetailClient({
    injuries,
    treatments,
    sessions,
    wellnessLogs,
    rpeLogs,
    externalLoad,
    valdTests = [],
    consultations = [],
    userRole = 'jugador',
    currentUserId,
    playerUserId
}: PlayerDetailClientProps) {
    const { t } = useI18n()
    const searchParams = useSearchParams()
    const [mounted, setMounted] = useState(false)
    const [activeTab, setActiveTab] = useState<'injuries' | 'treatments' | 'readaptation' | 'prevention' | 'load' | 'gps' | 'vald' | 'consultations'>('injuries')

    useEffect(() => {
        const tab = searchParams.get('tab')
        if (tab && ['injuries', 'treatments', 'readaptation', 'prevention', 'load', 'gps', 'vald', 'consultations'].includes(tab)) {
            setActiveTab(tab as any)
        }
    }, [searchParams])

    const GPS_METRICS = [
        { id: 'total_distance', label: t('players.load.total_distance'), unit: 'm' },
        { id: 'hsr_total', label: t('players.load.hsr_total'), unit: 'm' },
        { id: 'total_distance_min', label: t('players.load.dist_min'), unit: '' },
        { id: 'max_speed', label: t('players.load.vmax'), unit: 'km/h' },
        { id: 'player_load', label: t('players.load.player_load'), unit: 'ua' },
        { id: 'hmld', label: t('players.load.hmld'), unit: 'm' },
    ]

    useEffect(() => {
        setMounted(true)
    }, [])

    const readaptationSessions = sessions.filter(s => s.session_type === 'readaptation')
    const preventionSessions = sessions.filter(s => s.session_type !== 'readaptation')

    // --- Daily Load & ACWR Calculation ---
    const getLabelColor = (label: string) => {
        const l = (label || '').toUpperCase()
        if (l.includes('PARTIDO') || l === 'MD') return 'bg-rose-500 text-white'
        if (l.includes('MD-1')) return 'bg-amber-500 text-white'
        if (l.includes('MD-2')) return 'bg-orange-500 text-white'
        if (l.includes('MD-3')) return 'bg-purple-500 text-white'
        if (l.includes('MD-4')) return 'bg-primary/50 text-white'
        if (l.includes('MD+1') || l.includes('MD+2')) return 'bg-emerald-500 text-white'
        return 'bg-slate-500 text-white'
    }

    const dailyData = useMemo(() => {
        // 1. Group all available data by date
        const dataByDate: Record<string, { sessions: any[], wellness?: any }> = {}

        // Add sessions from table
        sessions.forEach(s => {
            const date = s.session_date
            if (!dataByDate[date]) dataByDate[date] = { sessions: [] }
            dataByDate[date].sessions.push({
                time: s.session_time,
                rpe: s.rpe || 0,
                duration: s.duration_minutes || 0,
                type: s.session_type,
                objective: s.objective
            })
        })

        // Add RPE logs (team sessions)
        rpeLogs.forEach(l => {
            const date = new Date(l.created_at).toISOString().split('T')[0]
            if (!dataByDate[date]) dataByDate[date] = { sessions: [] }
            dataByDate[date].sessions.push({
                time: l.session_time,
                rpe: l.rpe_value || 0,
                duration: l.session_duration || 0,
                type: 'group',
                objective: 'Sesión Grupal'
            })
        })

        // Add Wellness
        wellnessLogs.forEach(w => {
            const date = w.log_date
            if (!dataByDate[date]) dataByDate[date] = { sessions: [] }
            dataByDate[date].wellness = w
        })

        // 2. Calculate daily load (RPE * Duration)
        const loadMap: Record<string, number> = {}
        Object.keys(dataByDate).forEach(date => {
            loadMap[date] = dataByDate[date].sessions.reduce((sum, s) => sum + (s.rpe * s.duration), 0)
        })

        // 3. Get sorted dates to calculate ACWR
        const allDates = Object.keys(dataByDate).sort((a, b) => b.localeCompare(a))

        // 4. Calculate metrics for each day
        return allDates.map(date => {
            const dayInfo = dataByDate[date]
            const dStr = date
            const dObj = new Date(date)

            // Helper to get sum of loads in range [D-offset, D]
            const getLoadInRange = (days: number) => {
                let sum = 0
                for (let i = 0; i < days; i++) {
                    const d = new Date(dObj)
                    d.setDate(d.getDate() - i)
                    const key = d.toISOString().split('T')[0]
                    sum += loadMap[key] || 0
                }
                return sum
            }

            const acute = getLoadInRange(7)
            const chronicTotal = getLoadInRange(28)
            const chronic = chronicTotal / 4
            const ratio = chronic > 0 ? parseFloat((acute / chronic).toFixed(2)) : 0

            // Wellness Avg
            let wellnessAvg = 0
            if (dayInfo.wellness) {
                const w = dayInfo.wellness
                // We use the same scale logic: High is better (5 items)
                const sleep = Number(w.sleep_quality) || 0
                const stress = Number(w.stress_level) || 0
                const fatigue = Number(w.fatigue_level) || 0
                const pain = Number(w.pain_level) || 0
                const mood = Number(w.mood_level) || 3
                wellnessAvg = (sleep + (6 - stress) + (6 - fatigue) + (6 - pain) + mood) / 5
            }

            return {
                date,
                sessions: dayInfo.sessions.sort((a, b) => (a.time || '').localeCompare(b.time || '')),
                wellness: wellnessAvg,
                ratio
            }
        })
    }, [sessions, rpeLogs, wellnessLogs])

    // --- GPS Averages Calculation ---
    const gpsStats = useMemo(() => {
        if (!externalLoad || externalLoad.length === 0) return null

        const calculateAvg = (days: number) => {
            const now = new Date()
            const cutoff = new Date()
            cutoff.setDate(now.getDate() - days)

            const filtered = externalLoad.filter(l => new Date(l.date) >= cutoff)
            if (filtered.length === 0) return null

            const sums: Record<string, number> = {}
            filtered.forEach(l => {
                GPS_METRICS.forEach(m => {
                    sums[m.id] = (sums[m.id] || 0) + (Number(l[m.id]) || 0)
                })
            })

            const avgs: Record<string, number> = {}
            GPS_METRICS.forEach(m => {
                avgs[m.id] = sums[m.id] / filtered.length
            })
            return { avgs, count: filtered.length }
        }

        return {
            last7d: calculateAvg(7),
            last30d: calculateAvg(30),
            allTimeMax: {
                total_distance: Math.max(...externalLoad.map(l => Number(l.total_distance) || 0)),
                max_speed: Math.max(...externalLoad.map(l => Number(l.max_speed) || 0)),
                hsr_total: Math.max(...externalLoad.map(l => Number(l.hsr_total) || 0)),
                hmld: Math.max(...externalLoad.map(l => Number(l.hmld) || 0)),
            }
        }
    }, [externalLoad])

    const renderSessionCard = (session: any) => (
        <Link
            href={`/sessions/${session.id}`}
            key={session.id}
            className="card bg-card border border-border p-0 hover:shadow-xl transition-all group relative overflow-hidden block rounded-3xl shadow-sm hover:-translate-y-0.5 flex flex-col md:flex-row items-stretch min-h-[100px]"
        >
            <div className={`w-full md:w-3 h-2 md:h-auto ${session.session_type === 'readaptation' ? 'bg-orange-500' : 'bg-primary/50'}`} />
            <div className="flex-1 p-5 flex flex-col md:flex-row gap-6 items-start md:items-center">
                <div className="flex flex-row md:flex-col items-center md:items-start gap-3 w-full md:w-28 shrink-0">
                    <div className="text-3xl font-black text-muted-foreground/30 leading-none">
                        {session.session_type === 'prevention'
                            ? session.session_time?.substring(0, 5) || '10:00'
                            : `#${session.session_number}`
                        }
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground bg-muted px-2 py-1 rounded-lg whitespace-nowrap">
                        <Calendar className="w-3 h-3" />
                        {mounted ? new Date(session.session_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''}
                    </div>
                </div>
                <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-0.5 block">
                        {(session.session_type === 'readaptation' ? t('players.detail.readaptation') : t('players.detail.prevention'))}
                    </span>
                    <h3 className="text-lg font-bold text-foreground mb-0.5 group-hover:text-primary transition-colors truncate">
                        {session.objective || t('players.detail.undefined_objective')}
                    </h3>
                </div>
                <div className="flex items-center gap-3 w-full md:w-auto mt-2 md:mt-0 justify-end">
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold bg-primary/50/10 text-primary dark:text-blue-400 px-2.5 py-1 rounded-full whitespace-nowrap">
                            <Clock className="w-3 h-3" />
                            {session.duration_minutes} min
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold bg-muted text-muted-foreground px-2.5 py-1 rounded-full whitespace-nowrap">
                            RPE {session.rpe || '-'}
                        </div>
                    </div>
                    <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                        <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                </div>
            </div>
        </Link>
    )

    return (
        <div className="bg-card rounded-2xl shadow-soft overflow-hidden min-h-[500px] border border-border">
            {/* Tabs Header */}
            <div className="flex border-b border-border overflow-x-auto no-scrollbar">
                {[
                    { id: 'injuries', label: t('players.tabs.injuries'), icon: Activity, visible: true },
                    { id: 'treatments', label: t('players.tabs.treatments'), icon: Stethoscope, visible: true },
                    { id: 'readaptation', label: t('players.tabs.readaptation'), icon: Dumbbell, visible: true },
                    { id: 'prevention', label: t('players.tabs.prevention'), icon: Activity, visible: true },
                    { id: 'consultations', label: t('players.tabs.consultations'), icon: ShieldCheck, visible: userRole === 'medico' || userRole === 'admin' || (currentUserId === playerUserId) },
                    { id: 'load', label: t('players.tabs.internal_load'), icon: TrendingUp, visible: true },
                    { id: 'gps', label: t('players.tabs.external_load'), icon: Activity, visible: true },
                    { id: 'vald', label: t('assessments.vald_hub'), icon: Gauge, visible: true },
                ].filter(t => t.visible).map((tab: any) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex-1 min-w-[120px] py-4 text-sm font-medium flex items-center justify-center gap-2 transition-all relative
                            ${activeTab === tab.id ? 'text-primary' : 'text-muted-foreground hover:bg-muted'}
                        `}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                        {activeTab === tab.id && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary" />}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="p-6 bg-muted/30 min-h-[400px]">
                {activeTab === 'injuries' && (
                    <div className="space-y-4">
                        {injuries.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                                <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                {t('players.detail.no_injuries')}
                            </div>
                        ) : (
                            injuries.map((injury) => (
                                <Link href={`/injuries/${injury.id}`} key={injury.id} className="block group">
                                    <div className="bg-card p-5 rounded-xl border-l-4 border-l-destructive shadow-sm group-hover:shadow-md transition-all border-y border-r border-border">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h4 className="font-bold text-foreground text-lg group-hover:text-destructive transition-colors">{injury.diagnosis}</h4>
                                                <div className="flex gap-2 mt-1">
                                                    <span className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-md font-medium">{injury.injury_type}</span>
                                                    <span className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-md font-medium">{injury.body_zone}</span>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-bold text-destructive text-sm uppercase tracking-wider">{!injury.actual_recovery_date ? t('players.detail.active') : t('players.detail.recovered')}</p>
                                                <p className="text-xs text-muted-foreground font-medium mt-0.5">{mounted ? new Date(injury.injury_date).toLocaleDateString() : injury.injury_date}</p>
                                            </div>
                                        </div>
                                    </div>
                                </Link>
                            ))
                        )}
                    </div>
                )}

                {activeTab === 'treatments' && (
                    <div className="space-y-4">
                        {treatments.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                                <Stethoscope className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                No hay tratamientos registrados
                            </div>
                        ) : (
                            treatments.map((t) => (
                                <div key={t.id} className="bg-card p-5 rounded-xl border border-border shadow-sm hover:shadow-md transition-all">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-foreground text-base">{t.technique}</span>
                                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-primary/50/10 text-primary dark:text-blue-400 rounded-full border border-primary/50/20">{t.body_zone}</span>
                                        </div>
                                        <span className="text-xs font-bold text-muted-foreground bg-muted px-2 py-1 rounded-lg">{mounted ? new Date(t.treatment_date).toLocaleDateString() : ''}</span>
                                    </div>
                                    <p className="text-sm text-muted-foreground mb-4 italic">"{t.notes}"</p>
                                    <div className="flex items-center gap-4">
                                        <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                                            <Clock className="w-3.5 h-3.5" />
                                            {t.duration} min
                                        </div>
                                        <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                                            <Activity className="w-3.5 h-3.5" />
                                            Intensidad: {t.intensity}
                                        </div>
                                        <div className="ml-auto text-[10px] font-bold text-muted-foreground/60 flex items-center gap-1">
                                            <User className="w-3 h-3" />
                                            {t.profiles?.full_name || 'Personal'}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {activeTab === 'readaptation' && (
                    <div className="space-y-4">
                        {readaptationSessions.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                                <Dumbbell className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                No hay sesiones de readaptación
                            </div>
                        ) : (
                            readaptationSessions.map(renderSessionCard)
                        )}
                    </div>
                )}

                {activeTab === 'prevention' && (
                    <div className="space-y-4">
                        {preventionSessions.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                                <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                {t('players.detail.no_prevention')}
                            </div>
                        ) : (
                            preventionSessions.map(renderSessionCard)
                        )}
                    </div>
                )}

                {activeTab === 'load' && (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-separate border-spacing-y-2">
                            <thead>
                                <tr className="text-muted-foreground text-[10px] uppercase tracking-wider font-bold">
                                    <th className="px-4 py-2">{t('common.date')}</th>
                                    <th className="px-4 py-2">{t('players.load.wellness')}</th>
                                    <th className="px-4 py-2">{t('players.load.sessions_title')}</th>
                                    <th className="px-4 py-2 text-center">{t('players.load.acwr_ratio')}</th>
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {dailyData.map((day) => (
                                    <tr key={day.date} className="bg-card border border-border shadow-sm rounded-xl overflow-hidden hover:shadow-md transition-all">
                                        <td className="px-4 py-5 font-bold rounded-l-xl border-y border-l border-border whitespace-nowrap text-foreground">
                                            {mounted ? new Date(day.date).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: '2-digit' }) : day.date}
                                        </td>
                                        <td className="px-4 py-5 border-y border-border">
                                            {day.wellness > 0 ? (
                                                <div className="flex items-center gap-2">
                                                    <div className={`w-3 h-3 rounded-full ${day.wellness >= 4 ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : day.wellness >= 3 ? 'bg-yellow-500' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'}`} />
                                                    <span className="font-black text-slate-700">{day.wellness.toFixed(1)}</span>
                                                </div>
                                            ) : (
                                                <span className="text-slate-300">-</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-5 border-y border-border">
                                            <div className="flex flex-wrap gap-2">
                                                {day.sessions.length > 0 ? day.sessions.map((s, idx) => (
                                                    <div key={idx} className="flex flex-col bg-muted/50 px-3 py-1.5 rounded-lg border border-border min-w-[100px]">
                                                        <div className="flex items-center justify-between gap-3">
                                                            <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                                                <Clock className="w-3 h-3" /> {s.time || '??:??'}
                                                            </span>
                                                            <span className={`text-xs font-black ${s.rpe >= 7 ? 'text-red-600' : s.rpe >= 4 ? 'text-yellow-600' : 'text-green-600'}`}>
                                                                RPE {s.rpe}
                                                            </span>
                                                        </div>
                                                        <span className="text-[9px] text-slate-500 font-medium truncate max-w-[120px]" title={s.objective}>
                                                            {s.objective}
                                                        </span>
                                                    </div>
                                                )) : (
                                                    <span className="text-muted-foreground/50">{t('players.detail.no_sessions')}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-5 rounded-r-xl border-y border-r border-border text-center">
                                            {day.ratio > 0 ? (
                                                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-black text-xs ${day.ratio > 1.3 ? 'bg-red-50 text-red-700 border border-red-100' : day.ratio < 0.8 ? 'bg-primary/5 text-primary border border-blue-100' : 'bg-green-50 text-green-700 border border-green-100'}`}>
                                                    {day.ratio > 1.3 ? <TrendingUp className="w-3.5 h-3.5" /> : day.ratio < 0.8 ? <TrendingDown className="w-3.5 h-3.5" /> : null}
                                                    {day.ratio}
                                                </div>
                                            ) : (
                                                <span className="text-slate-300">-</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {dailyData.length === 0 && (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground mt-4">
                                <TrendingUp className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                {t('players.load.no_data')}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'gps' && (
                    <div className="space-y-6">
                        {externalLoad.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                                <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                {t('players.load.no_gps_data')}
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {[
                                        { label: t('players.load.gym_load_7d'), value: sessions.filter(s => new Date(s.session_date) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).reduce((sum, s) => sum + (Number(s.gym_volume) || 0), 0), unit: 'kg', icon: Dumbbell },
                                        { label: t('players.load.dist_avg_7d'), value: gpsStats?.last7d?.avgs.total_distance || 0, unit: 'm', secondary: `${t('players.load.max')}: ${gpsStats?.allTimeMax.total_distance.toFixed(0)}m` },
                                        { label: t('players.load.hsr_avg_7d'), value: gpsStats?.last7d?.avgs.hsr_total || 0, unit: 'm', secondary: `${t('players.load.max')}: ${gpsStats?.allTimeMax.hsr_total.toFixed(0)}m` },
                                        { label: t('players.load.intensity_avg_7d'), value: gpsStats?.last7d?.avgs.total_distance_min || 0, unit: 'm/min' },
                                    ].map((stat, i) => (
                                        <div key={i} className="bg-card p-5 rounded-2xl border border-border shadow-sm">
                                            <div className="flex items-center gap-2 mb-1">
                                                {stat.icon && <stat.icon className="w-3 h-3 text-primary" />}
                                                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">{stat.label}</p>
                                            </div>
                                            <p className="text-2xl font-black text-slate-900">
                                                {stat.value > 0 ? (mounted ? stat.value.toLocaleString() : stat.value) : '-'} <span className="text-sm text-slate-400 font-medium">{stat.unit}</span>
                                            </p>
                                            {stat.secondary && <p className="text-[9px] text-slate-400 mt-1 font-medium">{stat.secondary}</p>}
                                        </div>
                                    ))}
                                </div>

                                {/* Main Chart: HSR Stacked Breakdown */}
                                <div className="bg-card p-6 rounded-xl border border-border shadow-sm h-80">
                                    <h3 className="font-bold text-foreground mb-4">{t('players.load.hsr_profile')}</h3>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={[...externalLoad].reverse()}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                            <XAxis
                                                dataKey="date"
                                                tickFormatter={(val) => mounted ? new Date(val).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' }) : val}
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                            />
                                            <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                                            <RechartsTooltip
                                                contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}
                                                labelFormatter={(val) => mounted ? new Date(val).toLocaleDateString() : val}
                                            />
                                            <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                                            <Bar dataKey="hsr_21_24" name="21-24 km/h" fill="#FCD34D" stackId="key" radius={[0, 0, 0, 0]} />
                                            <Bar dataKey="hsr_24_28" name="24-28 km/h" fill="#F59E0B" stackId="key" radius={[0, 0, 0, 0]} />
                                            <Bar dataKey="hsr_plus_28" name=">28 km/h" fill="#EF4444" stackId="key" radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Second Chart: Mechanical vs Heart Rate */}
                                <div className="bg-card p-6 rounded-xl border border-border shadow-sm h-80">
                                    <h3 className="font-bold text-foreground mb-4">Carga Mecánica & Fisiológica</h3>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={[...externalLoad].reverse()}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                            <XAxis
                                                dataKey="date"
                                                tickFormatter={(val) => mounted ? new Date(val).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' }) : val}
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                            />
                                            <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                                            <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                                            <RechartsTooltip
                                                contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}
                                                labelFormatter={(val) => mounted ? new Date(val).toLocaleDateString() : val}
                                            />
                                            <Legend iconType="plainline" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                                            <Line yAxisId="left" type="monotone" dataKey="hmld" name="HMLD (m)" stroke="#3B82F6" strokeWidth={3} dot={{ r: 4 }} />
                                            <Line yAxisId="right" type="monotone" dataKey="red_zone" name={`${t('players.load.red_zone')} (min)`} stroke="#EF4444" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Detailed History Table */}
                                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mt-6">
                                    <div className="p-4 border-b border-border bg-muted/40">
                                        <h3 className="text-sm font-bold text-foreground">{t('players.load.detailed_history')}</h3>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-[11px]">
                                            <thead>
                                                <tr className="bg-muted/20 text-muted-foreground uppercase font-bold border-b border-border">
                                                    <th className="p-4">{t('common.date')}</th>
                                                    <th className="p-4">{t('common.type')}</th>
                                                    <th className="p-4">{t('players.metrics.gym_volume')} (kg)</th>
                                                    <th className="p-4">{t('players.load.total_distance')} (m)</th>
                                                    <th className="p-4">{t('players.load.dist_min')}</th>
                                                    <th className="p-4">{t('players.load.hsr_total')}</th>
                                                    <th className="p-4">{t('players.load.vmax')}</th>
                                                    <th className="p-4">{t('players.load.player_load')}</th>
                                                    <th className="p-4">{t('players.load.hmld')}</th>
                                                    <th className="p-4">{t('players.load.acc_label')}/{t('players.load.dec_label')}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {externalLoad.map((log, i) => (
                                                    <tr key={i} className="hover:bg-muted/30 transition-colors">
                                                        <td className="p-4 font-bold text-foreground">{mounted ? new Date(log.date).toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) : log.date}</td>
                                                        <td className="p-4 flex items-center gap-2">
                                                            <span className="text-muted-foreground whitespace-nowrap">
                                                                {log.session_type === 'match' ? 'Partido' : 'Entrenamiento'}
                                                            </span>
                                                            {(() => {
                                                                const cleanLabel = (log.session_label || '')
                                                                    .toUpperCase()
                                                                    .replace('ENTRENAMIENTO', '')
                                                                    .replace('PARTIDO', '')
                                                                    .trim();

                                                                if (!cleanLabel) return null;

                                                                return (
                                                                    <span className={`px-2 py-0.5 ${getLabelColor(log.session_label)} text-[8px] font-black rounded-full truncate max-w-[100px] shadow-sm`}>
                                                                        {cleanLabel}
                                                                    </span>
                                                                );
                                                            })()}
                                                        </td>
                                                        <td className="p-4">
                                                            <div className="flex items-center gap-1.5">
                                                                <Dumbbell className="w-3 h-3 text-indigo-500" />
                                                                <span className="font-bold text-indigo-600">
                                                                    {sessions.find(s => s.session_date === log.date)?.gym_volume || 0}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="p-4 font-black text-foreground">{(Number(log.total_distance) || 0).toFixed(0)}</td>
                                                        <td className="p-4 font-semibold text-primary/50">{(Number(log.total_distance_min) || 0).toFixed(1)}</td>
                                                        <td className="p-4">
                                                            <div className="flex flex-col">
                                                                <span className="font-bold text-orange-600">{(Number(log.hsr_total) || 0).toFixed(0)}</span>
                                                                <span className="text-[9px] text-slate-400">{(Number(log.hsr_efforts) || 0)} {t('players.load.efforts')}</span>
                                                            </div>
                                                        </td>
                                                        <td className="p-4 font-bold text-red-600">{(Number(log.max_speed) || 0).toFixed(1)}</td>
                                                        <td className="p-4">{(Number(log.player_load) || 0).toFixed(1)}</td>
                                                        <td className="p-4">{(Number(log.hmld) || 0).toFixed(0)}</td>
                                                        <td className="p-4">
                                                            <span className="text-green-600">+{log.accelerations || 0}</span> / <span className="text-red-500">-{log.decelerations || 0}</span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {activeTab === 'consultations' && (
                    <div className="space-y-6">
                        {consultations.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                                <Stethoscope className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                {t('players.detail.no_consultations')}
                            </div>
                        ) : (
                            consultations.map((c) => (
                                <div key={c.id} className="bg-card p-6 rounded-3xl border border-border shadow-sm hover:shadow-md transition-all space-y-4">
                                    <div className="flex justify-between items-start">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded-xl ${c.urgency === 'alta' ? 'bg-rose-100 text-rose-600' : 'bg-blue-100 text-primary'}`}>
                                                <AlertCircle className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h4 className="font-black text-slate-800 uppercase tracking-tight">{c.reason}</h4>
                                                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">{mounted ? new Date(c.consultation_date).toLocaleDateString() : ''} • {c.status}</p>
                                            </div>
                                        </div>
                                        <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${c.urgency === 'alta' ? 'bg-rose-500 text-white' :
                                            c.urgency === 'media' ? 'bg-amber-500 text-white' :
                                                'bg-emerald-500 text-white'
                                            }`}>
                                            {t(`common.${c.urgency === 'alta' ? 'high' : c.urgency === 'media' ? 'medium' : 'low'}` as any)}
                                        </div>
                                    </div>

                                    {/* Evaluation Summary */}
                                    {c.evaluation?.diagnosis && (
                                        <div className="p-4 bg-muted/50 rounded-2xl border border-border/50">
                                            <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mb-1">{t('players.consultations.evaluation')}</p>
                                            <p className="text-sm font-bold text-slate-700">{c.evaluation.diagnosis}</p>
                                            {c.evaluation.treatment_plan && (
                                                <p className="text-xs text-slate-500 mt-2 italic">"{c.evaluation.treatment_plan}"</p>
                                            )}
                                        </div>
                                    )}

                                    {/* Vitals & Meds */}
                                    <div className="flex flex-wrap gap-4">
                                        {c.vitals?.heart_rate && (
                                            <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                                                <Heart className="w-3.5 h-3.5 text-rose-500" />
                                                {c.vitals.heart_rate} ppm
                                            </div>
                                        )}
                                        {c.medical_history?.medications && (
                                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100">
                                                <Activity className="w-3.5 h-3.5 text-emerald-500" />
                                                {t('players.consultations.medication')}: {c.medical_history.medications}
                                            </div>
                                        )}
                                    </div>

                                    {/* Attachments */}
                                    {c.attachments && c.attachments.length > 0 && (
                                        <div className="flex gap-3 pt-2">
                                            {c.attachments.map((url: string, idx: number) => {
                                                const isImage = url.match(/\.(jpg|jpeg|png|webp|avif|gif)$/i)
                                                return (
                                                    <a
                                                        key={idx}
                                                        href={url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="relative w-14 h-14 rounded-2xl bg-muted border border-border overflow-hidden group hover:ring-2 hover:ring-primary/50 transition-all shadow-sm"
                                                    >
                                                        {isImage ? (
                                                            <div className="relative w-full h-full">
                                                                <Image
                                                                    src={getThumbnailUrl(url, 100, 100)}
                                                                    alt="Adjunto"
                                                                    fill
                                                                    className="object-cover group-hover:scale-110 transition-transform"
                                                                />
                                                                <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                                    <Upload className="w-4 h-4 text-white drop-shadow-md" />
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center bg-slate-100 group-hover:bg-primary/5">
                                                                <Upload className="w-6 h-6 text-muted-foreground group-hover:text-primary/50" />
                                                            </div>
                                                        )}
                                                    </a>
                                                )
                                            })}
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                )}
                {activeTab === 'vald' && (
                    <div className="space-y-6">
                        {valdTests.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                                <Gauge className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                {t('players.vald.no_data')}
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {/* Evolution Charts (Summarized) */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {Array.from(new Set(valdTests.map((t: any) => t.movement || t.test_type))).slice(0, 4).map((testId) => {
                                        const history = valdTests.filter((t: any) => (t.movement || t.test_type) === testId).reverse()
                                        if (history.length < 2) return null
                                        return (
                                            <div key={`chart-${testId}`} className="bg-card p-6 rounded-3xl border border-border shadow-sm">
                                                <h4 className="font-black text-slate-800 text-[10px] uppercase mb-4 tracking-wider">{t('players.vald.evolution')}: {testId}</h4>
                                                <div className="h-48">
                                                    <ResponsiveContainer width="100%" height="100%">
                                                        <LineChart data={history}>
                                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                                            <XAxis
                                                                dataKey="test_date"
                                                                tickFormatter={(val) => mounted ? new Date(val).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' }) : val}
                                                                tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }}
                                                            />
                                                            <YAxis tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} />
                                                            <RechartsTooltip
                                                                labelFormatter={(val) => mounted ? new Date(val).toLocaleDateString() : val}
                                                                contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                                                            />
                                                            <Line type="monotone" dataKey="left_value" name={t('players.vald.left')} stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
                                                            <Line type="monotone" dataKey="right_value" name={t('players.vald.right')} stroke="#f43f5e" strokeWidth={2} dot={{ r: 3 }} />
                                                        </LineChart>
                                                    </ResponsiveContainer>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>

                                {/* Detailed Tests Table (NEW) */}
                                <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
                                    <div className="p-4 border-b border-border bg-muted/40 flex justify-between items-center">
                                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">{t('players.load.detailed_history')} - VALD</h3>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-[11px]">
                                            <thead>
                                                <tr className="bg-muted/20 text-muted-foreground uppercase font-black border-b border-border">
                                                    <th className="p-4">{t('common.date')}</th>
                                                    <th className="p-4">{t('players.vald.test_type')}</th>
                                                    <th className="p-4">{t('players.vald.device')}</th>
                                                    <th className="p-4">{t('players.vald.left')}</th>
                                                    <th className="p-4">{t('players.vald.right')}</th>
                                                    <th className="p-4 text-center">{t('players.vald.asymmetry')}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {valdTests.map((test: any) => (
                                                    <tr key={test.id} className="hover:bg-muted/30 transition-colors group">
                                                        <td className="p-4">
                                                            <div className="flex flex-col">
                                                                <span className="font-bold text-slate-800 uppercase">{mounted ? new Date(test.test_date).toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) : test.test_date}</span>
                                                                <span className="text-[9px] text-slate-400 font-medium">{test.test_time?.substring(0, 5)}</span>
                                                            </div>
                                                        </td>
                                                        <td className="p-4">
                                                            <div className="flex flex-col">
                                                                <span className="font-black text-slate-700 uppercase tracking-tight">{test.movement || test.test_type}</span>
                                                                <span className="text-[9px] text-slate-400 font-bold">{test.position || ''} {test.direction ? `(${test.direction})` : ''}</span>
                                                            </div>
                                                        </td>
                                                        <td className="p-4">
                                                            <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full font-bold uppercase tracking-widest text-[9px] border border-slate-200">
                                                                {test.device}
                                                            </span>
                                                        </td>
                                                        <td className="p-4">
                                                            <span className="font-bold text-slate-700">{(Number(test.left_value) || 0).toFixed(1)}</span>
                                                            <span className="text-[9px] text-slate-400 ml-1">{test.test_type === 'Strength' ? 'N' : '°'}</span>
                                                        </td>
                                                        <td className="p-4">
                                                            <span className="font-bold text-slate-700">{(Number(test.right_value) || 0).toFixed(1)}</span>
                                                            <span className="text-[9px] text-slate-400 ml-1">{test.test_type === 'Strength' ? 'N' : '°'}</span>
                                                        </td>
                                                        <td className="p-4 text-center">
                                                            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-black text-[10px] ${Math.abs(Number(test.imbalance_pct) || 0) > 15 ? 'bg-rose-50 text-rose-700 border border-rose-100' : Math.abs(Number(test.imbalance_pct) || 0) > 10 ? 'bg-amber-50 text-amber-700 border border-amber-100' : 'bg-emerald-50 text-emerald-700 border border-emerald-100'}`}>
                                                                {(Number(test.imbalance_pct) || 0).toFixed(1)}%
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

            </div>
        </div>
    )
}
