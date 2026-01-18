'use client'

import { useState, useMemo } from 'react'
import Image from 'next/image'
import { getPermissions } from '@/lib/permissions'
import { getThumbnailUrl } from '@/lib/utils/media'
import { Activity, Stethoscope, Dumbbell, Calendar, Clock, AlertTriangle, ArrowRight, User, TrendingUp, TrendingDown, ShieldCheck, Heart, Upload, AlertCircle } from 'lucide-react'
import Link from 'next/link'

interface PlayerDetailClientProps {
    injuries: any[]
    treatments: any[]
    sessions: any[]
    wellnessLogs: any[]
    rpeLogs: any[]
    externalLoad: any[]
    consultations?: any[]
    userRole?: string
    currentUserId?: string
    playerUserId?: string
}

const GPS_METRICS = [
    { id: 'total_distance', label: 'Distancia', unit: 'm' },
    { id: 'hsr_total', label: 'HSR (SAI)', unit: 'm' },
    { id: 'total_distance_min', label: 'm/min', unit: '' },
    { id: 'max_speed', label: 'Vmax', unit: 'km/h' },
    { id: 'player_load', label: 'Load', unit: 'ua' },
    { id: 'hmld', label: 'HMLD', unit: 'm' },
]

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, LineChart, Line, Legend } from 'recharts'

export default function PlayerDetailClient({
    injuries,
    treatments,
    sessions,
    wellnessLogs,
    rpeLogs,
    externalLoad,
    consultations = [],
    userRole = 'jugador',
    currentUserId,
    playerUserId
}: PlayerDetailClientProps) {
    const [activeTab, setActiveTab] = useState<'injuries' | 'treatments' | 'readaptation' | 'prevention' | 'load' | 'gps' | 'consultations'>('injuries')

    const readaptationSessions = sessions.filter(s => s.session_type === 'readaptation')
    const preventionSessions = sessions.filter(s => s.session_type !== 'readaptation')

    // --- Daily Load & ACWR Calculation ---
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
                // We use the same negative scale logic as in dashboard for stress/fatigue/pain
                wellnessAvg = (w.sleep_quality + (6 - w.stress_level) + (6 - w.fatigue_level) + (6 - w.pain_level)) / 4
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
            <div className={`w-full md:w-3 h-2 md:h-auto ${session.session_type === 'readaptation' ? 'bg-orange-500' : 'bg-blue-500'}`} />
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
                        {new Date(session.session_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                    </div>
                </div>
                <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-0.5 block">
                        {(session.session_type === 'readaptation' ? 'Readaptación' : 'Prevención')}
                    </span>
                    <h3 className="text-lg font-bold text-foreground mb-0.5 group-hover:text-primary transition-colors truncate">
                        {session.objective || "Sin objetivo definido..."}
                    </h3>
                </div>
                <div className="flex items-center gap-3 w-full md:w-auto mt-2 md:mt-0 justify-end">
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2.5 py-1 rounded-full whitespace-nowrap">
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
                    { id: 'injuries', label: 'Lesiones', icon: Activity, visible: true },
                    { id: 'treatments', label: 'Tratamientos', icon: Stethoscope, visible: true },
                    { id: 'readaptation', label: 'Readaptación', icon: Dumbbell, visible: true },
                    { id: 'prevention', label: 'Prevención', icon: Activity, visible: true },
                    { id: 'consultations', label: 'Consultas Médicas', icon: ShieldCheck, visible: userRole === 'medico' || userRole === 'admin' || (currentUserId === playerUserId) },
                    { id: 'load', label: 'Carga Interna', icon: TrendingUp, visible: true },
                    { id: 'gps', label: 'Carga Externa', icon: Activity, visible: true },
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
                                No hay historial de lesiones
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
                                                <p className="font-bold text-destructive text-sm uppercase tracking-wider">{!injury.actual_recovery_date ? 'Activa' : 'Recuperada'}</p>
                                                <p className="text-xs text-muted-foreground font-medium mt-0.5">{new Date(injury.injury_date).toLocaleDateString('es-ES')}</p>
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
                                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-full border border-blue-500/20">{t.body_zone}</span>
                                        </div>
                                        <span className="text-xs font-bold text-muted-foreground bg-muted px-2 py-1 rounded-lg">{new Date(t.treatment_date).toLocaleDateString('es-ES')}</span>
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
                                No hay sesiones de prevención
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
                                    <th className="px-4 py-2">Fecha</th>
                                    <th className="px-4 py-2">Wellness</th>
                                    <th className="px-4 py-2">Sesiones (Hora y RPE)</th>
                                    <th className="px-4 py-2 text-center">Ratio A/C</th>
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {dailyData.map((day) => (
                                    <tr key={day.date} className="bg-card border border-border shadow-sm rounded-xl overflow-hidden hover:shadow-md transition-all">
                                        <td className="px-4 py-5 font-bold rounded-l-xl border-y border-l border-border whitespace-nowrap text-foreground">
                                            {new Date(day.date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: '2-digit' })}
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
                                                    <span className="text-muted-foreground/50">Sin sesiones</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-5 rounded-r-xl border-y border-r border-border text-center">
                                            {day.ratio > 0 ? (
                                                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-black text-xs ${day.ratio > 1.3 ? 'bg-red-50 text-red-700 border border-red-100' : day.ratio < 0.8 ? 'bg-blue-50 text-blue-700 border border-blue-100' : 'bg-green-50 text-green-700 border border-green-100'}`}>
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
                                No hay datos de carga disponibles todavía
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'gps' && (
                    <div className="space-y-6">
                        {externalLoad.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                                <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                No hay datos GPS registrados
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {[
                                        { label: 'Carga Gym (7d)', value: sessions.filter(s => new Date(s.session_date) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).reduce((sum, s) => sum + (Number(s.gym_volume) || 0), 0), unit: 'kg', icon: Dumbbell },
                                        { label: 'Distancia (Prom 7d)', value: gpsStats?.last7d?.avgs.total_distance || 0, unit: 'm', secondary: `Máx: ${gpsStats?.allTimeMax.total_distance.toFixed(0)}m` },
                                        { label: 'HSR SAI (Prom 7d)', value: gpsStats?.last7d?.avgs.hsr_total || 0, unit: 'm', secondary: `Máx: ${gpsStats?.allTimeMax.hsr_total.toFixed(0)}m` },
                                        { label: 'Intensidad (Prom 7d)', value: gpsStats?.last7d?.avgs.total_distance_min || 0, unit: 'm/min' },
                                    ].map((stat, i) => (
                                        <div key={i} className="bg-card p-5 rounded-2xl border border-border shadow-sm">
                                            <div className="flex items-center gap-2 mb-1">
                                                {stat.icon && <stat.icon className="w-3 h-3 text-primary" />}
                                                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">{stat.label}</p>
                                            </div>
                                            <p className="text-2xl font-black text-slate-900">
                                                {stat.value > 0 ? stat.value.toLocaleString() : '-'} <span className="text-sm text-slate-400 font-medium">{stat.unit}</span>
                                            </p>
                                            {stat.secondary && <p className="text-[9px] text-slate-400 mt-1 font-medium">{stat.secondary}</p>}
                                        </div>
                                    ))}
                                </div>

                                {/* Main Chart: HSR Stacked Breakdown */}
                                <div className="bg-card p-6 rounded-xl border border-border shadow-sm h-80">
                                    <h3 className="font-bold text-foreground mb-4">Perfil de Alta Velocidad (HSR Split)</h3>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={[...externalLoad].reverse()}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                            <XAxis
                                                dataKey="date"
                                                tickFormatter={(val) => new Date(val).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                            />
                                            <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                                            <RechartsTooltip
                                                contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}
                                                labelFormatter={(val) => new Date(val).toLocaleDateString('es-ES')}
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
                                                tickFormatter={(val) => new Date(val).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                            />
                                            <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                                            <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                                            <RechartsTooltip
                                                contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}
                                                labelFormatter={(val) => new Date(val).toLocaleDateString('es-ES')}
                                            />
                                            <Legend iconType="plainline" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                                            <Line yAxisId="left" type="monotone" dataKey="hmld" name="HMLD (m)" stroke="#3B82F6" strokeWidth={3} dot={{ r: 4 }} />
                                            <Line yAxisId="right" type="monotone" dataKey="red_zone" name="Zona Roja (min)" stroke="#EF4444" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Detailed History Table */}
                                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mt-6">
                                    <div className="p-4 border-b border-border bg-muted/40">
                                        <h3 className="text-sm font-bold text-foreground">Historial Detallado de Carga Externa (GPS + Gym)</h3>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-[11px]">
                                            <thead>
                                                <tr className="bg-muted/20 text-muted-foreground uppercase font-bold border-b border-border">
                                                    <th className="p-4">Fecha</th>
                                                    <th className="p-4">Tipo</th>
                                                    <th className="p-4">Vol. Gym (kg)</th>
                                                    <th className="p-4">Dist. (m)</th>
                                                    <th className="p-4">m/min</th>
                                                    <th className="p-4">HSR Total</th>
                                                    <th className="p-4">Vmax</th>
                                                    <th className="p-4">P. Load</th>
                                                    <th className="p-4">HMLD</th>
                                                    <th className="p-4">Acc/Dec</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {externalLoad.map((log, i) => (
                                                    <tr key={i} className="hover:bg-muted/30 transition-colors">
                                                        <td className="p-4 font-bold text-foreground">{new Date(log.date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}</td>
                                                        <td className="p-4 capitalize text-muted-foreground">{log.session_type === 'match' ? 'Partido' : log.session_type === 'training' ? 'Entreno' : 'Readap.'}</td>
                                                        <td className="p-4">
                                                            <div className="flex items-center gap-1.5">
                                                                <Dumbbell className="w-3 h-3 text-indigo-500" />
                                                                <span className="font-bold text-indigo-600">
                                                                    {sessions.find(s => s.session_date === log.date)?.gym_volume || 0}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="p-4 font-black text-foreground">{(Number(log.total_distance) || 0).toFixed(0)}</td>
                                                        <td className="p-4 font-semibold text-blue-500">{(Number(log.total_distance_min) || 0).toFixed(1)}</td>
                                                        <td className="p-4">
                                                            <div className="flex flex-col">
                                                                <span className="font-bold text-orange-600">{(Number(log.hsr_total) || 0).toFixed(0)}</span>
                                                                <span className="text-[9px] text-slate-400">{(Number(log.hsr_efforts) || 0)} esf.</span>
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
                                No hay consultas médicas registradas
                            </div>
                        ) : (
                            consultations.map((c) => (
                                <div key={c.id} className="bg-card p-6 rounded-3xl border border-border shadow-sm hover:shadow-md transition-all space-y-4">
                                    <div className="flex justify-between items-start">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded-xl ${c.urgency === 'alta' ? 'bg-rose-100 text-rose-600' : 'bg-blue-100 text-blue-600'}`}>
                                                <AlertCircle className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h4 className="font-black text-slate-800 uppercase tracking-tight">{c.reason}</h4>
                                                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">{new Date(c.consultation_date).toLocaleDateString()} • {c.status}</p>
                                            </div>
                                        </div>
                                        <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${c.urgency === 'alta' ? 'bg-rose-500 text-white' :
                                            c.urgency === 'media' ? 'bg-amber-500 text-white' :
                                                'bg-emerald-500 text-white'
                                            }`}>
                                            {c.urgency}
                                        </div>
                                    </div>

                                    {/* Evaluation Summary */}
                                    {c.evaluation?.diagnosis && (
                                        <div className="p-4 bg-muted/50 rounded-2xl border border-border/50">
                                            <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mb-1">Diagnóstico / Evaluación</p>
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
                                                Medicación: {c.medical_history.medications}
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
                                                        className="relative w-14 h-14 rounded-2xl bg-muted border border-border overflow-hidden group hover:ring-2 hover:ring-blue-500 transition-all shadow-sm"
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
                                                            <div className="w-full h-full flex items-center justify-center bg-slate-100 group-hover:bg-blue-50">
                                                                <Upload className="w-6 h-6 text-muted-foreground group-hover:text-blue-500" />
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
            </div>
        </div>
    )
}
