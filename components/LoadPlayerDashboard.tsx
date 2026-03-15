'use client'

import { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, Activity, TrendingUp, Zap, Gauge, Target, Calendar, Heart, Shield, MoveUp } from 'lucide-react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { useI18n } from '@/lib/i18n/I18nContext'

// Date-fns locales
import { ru, fr, enGB, es } from 'date-fns/locale'
const locales: Record<string, any> = { es, ru, fr, en: enGB }

interface LoadPlayerDashboardProps {
    player: any
    sessions: any[]
}

export default function LoadPlayerDashboard({ player, sessions }: LoadPlayerDashboardProps) {
    const { t, language } = useI18n()
    const [mounted, setMounted] = useState(false)
    const [selectedSessionId, setSelectedSessionId] = useState(sessions[0]?.id || null)

    const localeMap: Record<string, string> = { 'es': 'es-ES', 'en': 'en-GB', 'fr': 'fr-FR', 'ru': 'ru-RU' }
    const currentLocaleStr = localeMap[language] || 'es-ES'
    const getLabelColor = (label: string, type: string) => {
        const l = (label || '').toUpperCase()
        if (type === 'match' || l.includes('PARTIDO') || l.includes('MATCH') || l === 'MD') return 'bg-rose-500/20 text-rose-100 border-rose-300/50'
        if (l.includes('MD-1')) return 'bg-amber-500/20 text-amber-100 border-amber-300/50'
        if (l.includes('MD-2')) return 'bg-orange-500/20 text-orange-100 border-orange-300/50'
        if (l.includes('MD-3')) return 'bg-purple-500/20 text-purple-100 border-purple-300/50'
        if (l.includes('MD-4')) return 'bg-primary/50/20 text-blue-100 border-blue-300/50'
        if (l.includes('MD+1') || l.includes('MD+2')) return 'bg-emerald-500/20 text-emerald-100 border-emerald-300/50'
        return 'bg-white/10 text-white border-white/20'
    }

    useEffect(() => {
        setMounted(true)
    }, [])

    // 1. Aggregate sessions by Date to prevent duplicates (Sum values only if distinct)
    const uniqueSessions = useMemo(() => {
        const grouped: Record<string, any[]> = {}

        // First group by date
        sessions.forEach(s => {
            const dateStr = s.date
            if (!grouped[dateStr]) grouped[dateStr] = []
            grouped[dateStr].push({ ...s })
        })

        // Then process each day to merge or keep separate
        const result: any[] = []
        Object.entries(grouped).forEach(([date, daySessions]) => {
            if (daySessions.length === 1) {
                result.push(daySessions[0])
                return
            }

            // Deduplicate suspicious duplicates (same distance) within the same day
            const dailyResults: any[] = []
            daySessions.forEach(current => {
                const duplicate = dailyResults.find(prev =>
                    Math.abs(Number(prev.total_distance) - Number(current.total_distance)) < 5 ||
                    (prev.start_time && current.start_time && prev.start_time.substring(0, 5) === current.start_time.substring(0, 5))
                )

                if (duplicate) {
                    // It's a duplicate of something we already have today.
                    // Keep the one with MORE data (e.g. more accelerations or hsr)
                    const prevScore = (Number(duplicate.accelerations) || 0) + (Number(duplicate.hsr_total) || 0)
                    const currScore = (Number(current.accelerations) || 0) + (Number(current.hsr_total) || 0)

                    if (currScore > prevScore) {
                        // Replace duplicate with current if it has better stats
                        Object.assign(duplicate, current)
                    }
                } else {
                    dailyResults.push(current)
                }
            })

            // Now merge the distinct sessions of the day
            if (dailyResults.length === 1) {
                result.push(dailyResults[0])
            } else {
                const merged = { ...dailyResults[0] }
                const numericKeys = [
                    'total_distance', 'total_distance_min', 'hsr_total', 'hsr_distance',
                    'hsr_21_24', 'hsr_24_28', 'hsr_plus_28', 'hsr_efforts',
                    'player_load', 'hmld', 'explosive_efforts', 'accelerations', 'decelerations',
                    'red_zone',
                    'dive_count', 'dive_left_count', 'dive_right_count', 'dive_center_count',
                    'dive_load_left', 'dive_load_right', 'dive_load_center',
                    'impact_dive_load_left_high', 'impact_dive_load_right_high',
                    'total_jumps', 'ima_jump_count_high',
                    'accel_b1_avg_efforts', 'decel_b1_avg_efforts', 'accel_decel_efforts',
                    'dive_load_min', 'avg_time_to_feet'
                ]

                for (let i = 1; i < dailyResults.length; i++) {
                    const s = dailyResults[i]
                    numericKeys.forEach(k => {
                        merged[k] = (Number(merged[k]) || 0) + (Number(s[k]) || 0)
                    })

                    // Simple max for speed/hr
                    merged.max_speed = Math.max(Number(merged.max_speed) || 0, Number(s.max_speed) || 0)
                    merged.hr_max = Math.max(Number(merged.hr_max) || 0, Number(s.hr_max) || 0)
                }
                result.push(merged)
            }
        })

        // Sort by date descending
        return result.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }, [sessions])

    const selectedSession = useMemo(() => {
        return uniqueSessions.find(s => s.id === selectedSessionId) || uniqueSessions[0]
    }, [selectedSessionId, uniqueSessions])

    // Calcular datos semanales (últimos 7 días)
    const weeklyData = useMemo(() => {
        const today = new Date()
        const sevenDaysAgo = new Date(today)
        sevenDaysAgo.setDate(today.getDate() - 7)

        const recentSessions = uniqueSessions.filter(s => new Date(s.date) >= sevenDaysAgo)

        if (recentSessions.length === 0) return null

        // HSR Fallback Logic: Use hsr_total sum, if 0 try hsr_distance
        const getHsr = (s: any) => Number(s.hsr_total) || Number(s.hsr_distance) || 0

        const sum = (key: string) => recentSessions.reduce((acc, s) => {
            if (key === 'hsr_total') return acc + getHsr(s)
            return acc + (Number(s[key]) || 0)
        }, 0)

        const avg = (key: string) => sum(key) / recentSessions.length

        return {
            total_distance: { sum: sum('total_distance'), avg: avg('total_distance') },
            total_distance_min: { sum: sum('total_distance_min'), avg: avg('total_distance_min') },
            hsr_total: { sum: sum('hsr_total'), avg: avg('hsr_total') }, // Uses fallback
            hsr_21_24: { sum: sum('hsr_21_24'), avg: avg('hsr_21_24') },
            hsr_24_28: { sum: sum('hsr_24_28'), avg: avg('hsr_24_28') },
            hsr_plus_28: { sum: sum('hsr_plus_28'), avg: avg('hsr_plus_28') },
            max_speed: { sum: sum('max_speed'), avg: avg('max_speed') },
            player_load: { sum: sum('player_load'), avg: avg('player_load') },
            hmld: { sum: sum('hmld'), avg: avg('hmld') },
            accelerations: { sum: sum('accelerations'), avg: avg('accelerations') },
            decelerations: { sum: sum('decelerations'), avg: avg('decelerations') },
            red_zone: { sum: sum('red_zone'), avg: avg('red_zone') },
            hsr_efforts: { sum: sum('hsr_efforts'), avg: avg('hsr_efforts') },
            hr_max: { sum: sum('hr_max'), avg: avg('hr_max') },
            hr_max_percent: { sum: sum('hr_max_percent'), avg: avg('hr_max_percent') },
            running_imbalance: { avg: avg('running_imbalance') },
            sessionCount: recentSessions.length
        }
    }, [uniqueSessions])

    // Calcular valores máximos históricos para TODOS los parámetros
    const maxValues = useMemo(() => {
        const matchSessions = uniqueSessions.filter(s => s.session_type === 'match')
        const trainingSessions = uniqueSessions.filter(s => s.session_type === 'training')

        const getMax = (sessions: any[], key: string) => {
            if (sessions.length === 0) return { value: 0, date: null }
            // HSR Fallback inside Max Calc
            const getValue = (sess: any, k: string) => {
                if (k === 'hsr_total') return Number(sess.hsr_total) || Number(sess.hsr_distance) || 0
                return Number(sess[k]) || 0
            }

            const maxSession = sessions.reduce((max, s) => getValue(s, key) > getValue(max, key) ? s : max)
            return { value: getValue(maxSession, key), date: maxSession.date }
        }

        const isGk = player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')
        
        const gkMetricsKeys = [
            'dive_count', 'dive_left_count', 'dive_right_count', 'dive_center_count',
            'dive_load_left', 'dive_load_right', 'dive_load_center',
            'impact_dive_load_left_high', 'impact_dive_load_right_high',
            'total_jumps', 'ima_jump_count_high',
            'accel_b1_avg_efforts', 'decel_b1_avg_efforts', 'accel_decel_efforts',
            'dive_load_min', 'avg_time_to_feet'
        ]

        const metrics = isGk ? gkMetricsKeys : [
            'total_distance', 'total_distance_min', 'hsr_total', 'hsr_21_24', 'hsr_24_28',
            'hsr_plus_28', 'max_speed', 'player_load', 'hmld', 'accelerations',
            'decelerations', 'red_zone', 'hsr_efforts', 'hr_max', 'hr_max_percent'
        ]

        const result: any = { match: {}, training: {} }

        // Max values for most metrics
        metrics.forEach(metric => {
            result.match[metric] = getMax(matchSessions, metric)
            result.training[metric] = getMax(trainingSessions, metric)
        })

        // Average for running_imbalance
        const getAvg = (sessions: any[], key: string) => {
            if (sessions.length === 0) return { value: 0, date: null }
            const validSessions = sessions.filter(s => s[key] !== null && s[key] !== undefined)
            if (validSessions.length === 0) return { value: 0, date: null }
            const avg = validSessions.reduce((acc, s) => acc + (Number(s[key]) || 0), 0) / validSessions.length
            return { value: avg, date: null } // Date is not relevant for average
        }

        result.match['running_imbalance'] = getAvg(matchSessions, 'running_imbalance')
        result.training['running_imbalance'] = getAvg(trainingSessions, 'running_imbalance')

        return result
    }, [uniqueSessions])

    // Helper para el semáforo de intensidad (Porcentaje respecto al Máximo en Partido)
    const getIntensityColor = (pct: number) => {
        if (pct >= 40 && pct <= 60) return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
        if ((pct > 20 && pct < 40) || (pct > 60 && pct < 80)) return 'text-orange-400 bg-orange-400/10 border-orange-400/20'
        return 'text-red-400 bg-red-400/10 border-red-400/20'
    }

    const renderMetricWithPct = (label: string, value: any, unit: string, Icon: any, key: string) => {
        let valNum = Number(value || 0)

        // HSR Fallback for HSR Total Display
        if (key === 'hsr_total' && valNum === 0 && selectedSession.hsr_distance > 0) {
            valNum = Number(selectedSession.hsr_distance)
        }

        // Corrección para imbalance si viene multiplicado (error común en Catapult Gen2)
        if (key === 'running_imbalance' && valNum > 100) {
            valNum = valNum / 100
        }

        let pct: number | null = null

        // Solo mostrar porcentaje si no es un partido y tenemos un máximo de partido registrado
        if (selectedSession.session_type !== 'match' && maxValues.match[key]?.value > 0) {
            const referenceValue = key === 'running_imbalance' && maxValues.match[key].value > 100
                ? maxValues.match[key].value / 100
                : maxValues.match[key].value
            pct = (valNum / referenceValue) * 100
        }

        return (
            <div className="bg-white/10 backdrop-blur-sm p-3 rounded-xl border border-white/20 flex flex-col justify-between h-full group transition-all hover:bg-white/15">
                <div className="flex justify-between items-center mb-1">
                    <Icon className="w-3 h-3 text-white/50" />
                    {pct !== null && (
                        <span className={`text-[11px] font-black px-2 py-0.5 rounded-full border border-white/10 ${getIntensityColor(pct)} leading-none shadow-sm`}>
                            {pct.toFixed(0)}%
                        </span>
                    )}
                </div>
                <div>
                    <p className="text-lg font-black leading-tight">
                        {valNum.toFixed(unit === 'km/h' || unit === 'm/min' || key === 'running_imbalance' ? 1 : 0)}
                        <span className="text-[10px] text-white/60 ml-1 font-medium">{unit}</span>
                    </p>
                    <p className="text-[9px] uppercase font-bold text-white/40 tracking-tight mt-0.5 truncate">{label}</p>
                </div>
            </div>
        )
    }

    // Datos para gráficas (últimas 10 sesiones)
    const chartData = useMemo(() => {
        const last10 = uniqueSessions.slice(0, 10).reverse()
        return last10.map(s => ({
            date: mounted ? new Date(s.date).toLocaleDateString(currentLocaleStr, { day: '2-digit', month: '2-digit' }) : s.date,
            hsr: Number(s.hsr_total) || Number(s.hsr_distance) || 0, // Fallback
            distance: Number(s.total_distance) || 0,
            accelerations: Number(s.accelerations) || 0,
            decelerations: Number(s.decelerations) || 0
        }))
    }, [uniqueSessions, mounted, currentLocaleStr])

    if (!selectedSession) {
        return (
            <div className="text-center py-20">
                <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p className="text-muted-foreground">{t('load.no_data')}</p>
                <Link href="/load" className="text-primary hover:underline mt-4 inline-block">
                    {t('load.load_dashboard')}
                </Link>
            </div>
        )
    }

    return (
        <div className="space-y-6 pb-12 animate-fade-in">
            {/* Header con navegación y selector de sesión */}
            <div className="bg-gradient-to-r from-primary to-primary text-white p-6 rounded-[2rem] shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-32 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16"></div>

                <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link
                            href="/load"
                            className="w-12 h-12 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-2xl transition-all"
                        >
                            <ArrowLeft className="w-6 h-6" />
                        </Link>

                        <div className="w-16 h-16 rounded-full bg-white/10 overflow-hidden relative shadow-lg">
                            {player.photo_url && player.photo_url.length > 0 ? (
                                <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                            ) : (
                                <div className="flex items-center justify-center h-full text-2xl font-bold">
                                    {player.name.charAt(0)}
                                </div>
                            )}
                        </div>

                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-100/60 mb-1">
                                {t('load.title_external')}
                            </p>
                            <h1 className="text-2xl font-black tracking-tight">
                                {player.number && `#${player.number} - `}{player.name}
                            </h1>
                            <p className="text-sm text-blue-100/80 font-medium">{player.position}</p>
                        </div>
                    </div>

                    <div className="w-full md:w-auto">
                        <label className="block text-[10px] font-black uppercase tracking-wider text-blue-100/60 mb-2">
                            {t('load.select_session')}
                        </label>
                        <select
                            value={selectedSessionId || ''}
                            onChange={(e) => setSelectedSessionId(e.target.value)}
                            className="w-full md:w-64 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white font-bold focus:ring-2 focus:ring-white/30 outline-none backdrop-blur-sm"
                        >
                            {uniqueSessions.map(s => (
                                <option key={s.id} value={s.id} className="text-gray-900">
                                    {mounted ? new Date(s.date).toLocaleDateString(currentLocaleStr) : s.date} - {s.session_label || (s.session_type === 'match' ? t('load.match') : t('load.training'))}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Gráficas - Parte Superior y más pequeñas */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Gráfica 1: HSR */}
                <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                    <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                        <Zap className="w-4 h-4 text-orange-500" />
                        {t('load.hsr_section')} (SAI)
                    </h3>
                    <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    contentStyle={{
                                        borderRadius: '12px',
                                        border: '1px solid hsl(var(--border))',
                                        backgroundColor: 'white',
                                        color: '#0f172a',
                                        fontSize: '12px',
                                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                                        padding: '12px'
                                    }}
                                    itemStyle={{ color: '#0f172a' }}
                                    labelStyle={{ color: '#0f172a', fontWeight: 'bold' }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="hsr"
                                    name={t('load.hsr_total')}
                                    stroke="#f97316"
                                    strokeWidth={2}
                                    dot={{ r: 3 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Gráfica 2: Distancia */}
                <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                    <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-500" />
                        {t('load.total_distance')}
                    </h3>
                    <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    contentStyle={{
                                        borderRadius: '12px',
                                        border: '1px solid hsl(var(--border))',
                                        backgroundColor: 'white',
                                        color: '#0f172a',
                                        fontSize: '12px',
                                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                                        padding: '12px'
                                    }}
                                    itemStyle={{ color: '#0f172a' }}
                                    labelStyle={{ color: '#0f172a', fontWeight: 'bold' }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="distance"
                                    name={t('load.total_distance')}
                                    stroke="#10b981"
                                    strokeWidth={2}
                                    dot={{ r: 3 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Gráfica 3: Aceleraciones vs Deceleraciones */}
                <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                    <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-primary/50" />
                        {t('load.team_avg_acc_dec').split(': ')[1] || 'Acc/Dec'}
                    </h3>
                    <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    contentStyle={{
                                        borderRadius: '12px',
                                        border: '1px solid hsl(var(--border))',
                                        backgroundColor: 'white',
                                        color: '#0f172a',
                                        fontSize: '12px',
                                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                                        padding: '12px'
                                    }}
                                    itemStyle={{ color: '#0f172a' }}
                                    labelStyle={{ color: '#0f172a', fontWeight: 'bold' }}
                                />
                                <Bar dataKey="accelerations" name={t('load.accelerations')} fill="#10b981" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="decelerations" name={t('load.decelerations')} fill="#ef4444" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Tarjeta de Sesión - Estilo Readaptación con Categorías */}
            <div className="card bg-gradient-to-br from-primary to-primary text-white p-8 rounded-3xl shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-40 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20"></div>

                <div className="relative">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-100/60 mb-1">
                                {t('load.title_external').split('Dashboard de ')[1] || t('load.title_external')}
                            </p>
                            <h2 className="text-2xl font-black tracking-tight">
                                {mounted ? new Date(selectedSession.date).toLocaleDateString(currentLocaleStr, { day: 'numeric', month: 'long', year: 'numeric' }) : selectedSession.date}
                            </h2>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="px-3 py-1 bg-white/10 text-white border border-white/20 rounded-full text-xs font-bold shadow-sm backdrop-blur-sm">
                                {selectedSession.session_type === 'match' ? t('load.match_icon') : t('load.training_icon')}
                            </span>
                            {(() => {
                                const cleanLabel = (selectedSession.session_label || '')
                                    .toUpperCase()
                                    .replace('ENTRENAMIENTO', '')
                                    .replace('PARTIDO', '')
                                    .trim();

                                if (!cleanLabel) return null;

                                return (
                                    <span className={`px-3 py-1 rounded-full text-xs font-black shadow-lg border-2 border-white/30 transition-all ${getLabelColor(selectedSession.session_label, selectedSession.session_type)}`}>
                                        {cleanLabel}
                                    </span>
                                );
                            })()}
                        </div>
                    </div>

                    {/* Si es portero, saltamos las métricas de campo y solo mostramos las de portero. Si no es portero, mostramos el Dashboard normal. */}
                    {!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? (
                        <div className="space-y-6">
                            {/* Categoría 1: Intensidad y Velocidad */}
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-white/80 mb-3 flex items-center gap-2">
                                    <Activity className="w-4 h-4" />
                                    {t('load.intensity_velocity')}
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    {renderMetricWithPct(t('load.total_distance'), selectedSession.total_distance, 'm', Activity, 'total_distance')}
                                    {renderMetricWithPct(t('load.dist_min'), selectedSession.total_distance_min, 'm/min', TrendingUp, 'total_distance_min')}
                                    {renderMetricWithPct(t('load.vmax'), selectedSession.max_speed, 'km/h', Gauge, 'max_speed')}
                                    {renderMetricWithPct(t('load.player_load'), selectedSession.player_load, 'ua', Target, 'player_load')}
                                </div>
                            </div>

                            {/* Categoría 2: High Speed Running */}
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-white/80 mb-3 flex items-center gap-2">
                                    <Zap className="w-4 h-4" />
                                    {t('load.hsr_section')}
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                                    {renderMetricWithPct(t('load.hsr_total'), selectedSession.hsr_total, 'm', Zap, 'hsr_total')}
                                    {renderMetricWithPct(t('load.hsr_21_24'), selectedSession.hsr_21_24, 'm', Zap, 'hsr_21_24')}
                                    {renderMetricWithPct(t('load.hsr_24_28'), selectedSession.hsr_24_28, 'm', Zap, 'hsr_24_28')}
                                    {renderMetricWithPct(t('load.hsr_plus_28'), selectedSession.hsr_plus_28, 'm', Zap, 'hsr_plus_28')}
                                    {renderMetricWithPct(t('load.hsr_efforts'), selectedSession.hsr_efforts, '', Zap, 'hsr_efforts')}
                                </div>
                            </div>

                            {/* Categoría 3: Neuromuscular */}
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-white/80 mb-3 flex items-center gap-2">
                                    <Target className="w-4 h-4" />
                                    {t('load.neuromuscular')}
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                    {renderMetricWithPct(t('load.hmld'), selectedSession.hmld, 'm', Target, 'hmld')}
                                    {renderMetricWithPct(t('load.accelerations'), selectedSession.accelerations, '', TrendingUp, 'accelerations')}
                                    {renderMetricWithPct(t('load.decelerations'), selectedSession.decelerations, '', TrendingUp, 'decelerations')}
                                </div>
                            </div>

                            {/* Categoría 4: Salud y Biomecánica */}
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-white/80 mb-3 flex items-center gap-2">
                                    <Activity className="w-4 h-4" />
                                    {t('load.health_biomechanics')}
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    {renderMetricWithPct(t('load.red_zone_min'), selectedSession.red_zone, 'min', Activity, 'red_zone')}
                                    {renderMetricWithPct(t('load.hr_max'), selectedSession.hr_max, 'bpm', Heart, 'hr_max')}
                                    {renderMetricWithPct(t('load.hr_max_percent'), selectedSession.hr_max_percent, '%', Activity, 'hr_max_percent')}
                                    {renderMetricWithPct(t('load.r_imbalance'), selectedSession.running_imbalance, '%', Activity, 'running_imbalance')}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-6 flex flex-col h-full max-h-[800px] overflow-y-auto pr-2 custom-scrollbar">
                            {/* Dives */}
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-white/80 mb-3 flex items-center gap-2">
                                    <Shield className="w-4 h-4" />
                                    {t('load.gk_metrics') || 'Métricas de Portero'} - Dives
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    {renderMetricWithPct(t('load.dive_count'), selectedSession.dive_count, '', Shield, 'dive_count')}
                                    {renderMetricWithPct(t('load.dive_left'), selectedSession.dive_left_count, '', Shield, 'dive_left_count')}
                                    {renderMetricWithPct(t('load.dive_right'), selectedSession.dive_right_count, '', Shield, 'dive_right_count')}
                                    {renderMetricWithPct(t('load.dive_center'), selectedSession.dive_center_count, '', Shield, 'dive_center_count')}
                                </div>
                            </div>
                            {/* Dive Load */}
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-white/80 mb-3 flex items-center gap-2">
                                    <Activity className="w-4 h-4" />
                                    Dive Load
                                </h3>
                                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                                    {renderMetricWithPct(t('load.dive_load_left'), selectedSession.dive_load_left, 'ua', Activity, 'dive_load_left')}
                                    {renderMetricWithPct(t('load.dive_load_right'), selectedSession.dive_load_right, 'ua', Activity, 'dive_load_right')}
                                    {renderMetricWithPct(t('load.dive_load_center'), selectedSession.dive_load_center, 'ua', Activity, 'dive_load_center')}
                                    {renderMetricWithPct(t('load.impact_dive_load_left_high'), selectedSession.impact_dive_load_left_high, 'ua', Activity, 'impact_dive_load_left_high')}
                                    {renderMetricWithPct(t('load.impact_dive_load_right_high'), selectedSession.impact_dive_load_right_high, 'ua', Activity, 'impact_dive_load_right_high')}
                                    {renderMetricWithPct(t('load.dive_load_min'), selectedSession.dive_load_min, 'ua/min', Activity, 'dive_load_min')}
                                    {renderMetricWithPct(t('load.avg_time_to_feet'), selectedSession.avg_time_to_feet, 's', Activity, 'avg_time_to_feet')}
                                </div>
                            </div>
                            {/* Jumps and Efforts */}
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-white/80 mb-3 flex items-center gap-2">
                                    <Target className="w-4 h-4" />
                                    Jumps & Efforts
                                </h3>
                                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                                    {renderMetricWithPct(t('load.total_jumps'), selectedSession.total_jumps, '', MoveUp, 'total_jumps')}
                                    {renderMetricWithPct(t('load.ima_jump_count_high'), selectedSession.ima_jump_count_high, '', MoveUp, 'ima_jump_count_high')}
                                    {renderMetricWithPct(t('load.accel_b1_avg_efforts'), selectedSession.accel_b1_avg_efforts, '', TrendingUp, 'accel_b1_avg_efforts')}
                                    {renderMetricWithPct(t('load.decel_b1_avg_efforts'), selectedSession.decel_b1_avg_efforts, '', TrendingUp, 'decel_b1_avg_efforts')}
                                    {renderMetricWithPct(t('load.accel_decel_efforts'), selectedSession.accel_decel_efforts, '', Target, 'accel_decel_efforts')}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Sección: Datos Semanales */}
            {weeklyData && (
                <div className="card bg-card p-8 rounded-3xl shadow-lg border border-border">
                    <h2 className="text-2xl font-black text-foreground uppercase tracking-tight mb-6 flex items-center gap-2">
                        <TrendingUp className="w-6 h-6 text-purple-500" />
                        {t('load.weekly_data_title').replace('{count}', weeklyData.sessionCount.toString())}
                    </h2>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Acumulados */}
                        <div>
                            <h3 className="text-lg font-black text-foreground mb-4 uppercase tracking-tight text-primary">📊 {t('load.accumulated')}</h3>
                            <div className="grid grid-cols-2 gap-3">
                                {!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? [
                                    { label: t('load.total_distance'), value: weeklyData.total_distance.sum, unit: 'm' },
                                    { label: t('load.dist_min'), value: weeklyData.total_distance_min.sum, unit: 'm/min' },
                                    { label: t('load.hsr_total'), value: weeklyData.hsr_total.sum, unit: 'm' },
                                    { label: t('load.hsr_21_24'), value: weeklyData.hsr_21_24.sum, unit: 'm' },
                                    { label: t('load.hsr_24_28'), value: weeklyData.hsr_24_28.sum, unit: 'm' },
                                    { label: t('load.hsr_plus_28'), value: weeklyData.hsr_plus_28.sum, unit: 'm' },
                                    { label: t('load.vmax'), value: weeklyData.max_speed.sum, unit: 'km/h' },
                                    { label: t('load.player_load'), value: weeklyData.player_load.sum, unit: 'ua' },
                                    { label: t('load.hmld'), value: weeklyData.hmld.sum, unit: 'm' },
                                    { label: t('load.accelerations'), value: weeklyData.accelerations.sum, unit: '' },
                                    { label: t('load.decelerations'), value: weeklyData.decelerations.sum, unit: '' },
                                    { label: t('load.red_zone_min'), value: weeklyData.red_zone.sum, unit: 'min' },
                                    { label: t('load.hsr_efforts'), value: weeklyData.hsr_efforts.sum, unit: '' },
                                    { label: t('load.hr_max'), value: weeklyData.hr_max.sum, unit: 'bpm' },
                                    { label: t('load.hr_max_percent'), value: weeklyData.hr_max_percent.sum, unit: '%' },
                                    { label: `${t('load.r_imbalance')} (${t('load.averages').toLowerCase()})`, value: weeklyData.running_imbalance.avg, unit: '%' },
                                ].map((metric, idx) => (
                                    <div key={idx} className="bg-primary/5/50 dark:bg-blue-900/10 p-3 rounded-xl border border-blue-100 dark:border-blue-800/30">
                                        <p className="text-lg font-black text-foreground">
                                            {metric.value.toFixed(metric.unit === 'km/h' || metric.unit === 'm/min' || metric.label.includes('Imbalance') ? 1 : 0)}
                                            <span className="text-xs text-muted-foreground ml-1">{metric.unit}</span>
                                        </p>
                                        <p className="text-[9px] uppercase font-bold text-muted-foreground">{metric.label}</p>
                                    </div>
                                )) : [
                                    { key: 'dive_count', label: t('load.dive_count'), unit: '' },
                                    { key: 'dive_left_count', label: t('load.dive_left'), unit: '' },
                                    { key: 'dive_right_count', label: t('load.dive_right'), unit: '' },
                                    { key: 'dive_center_count', label: t('load.dive_center'), unit: '' },
                                    { key: 'dive_load_left', label: t('load.dive_load_left'), unit: 'ua' },
                                    { key: 'dive_load_right', label: t('load.dive_load_right'), unit: 'ua' },
                                    { key: 'dive_load_center', label: t('load.dive_load_center'), unit: 'ua' },
                                    { key: 'impact_dive_load_left_high', label: t('load.impact_dive_load_left_high'), unit: 'ua' },
                                    { key: 'impact_dive_load_right_high', label: t('load.impact_dive_load_right_high'), unit: 'ua' },
                                    { key: 'total_jumps', label: t('load.total_jumps'), unit: '' },
                                    { key: 'ima_jump_count_high', label: t('load.ima_jump_count_high'), unit: '' },
                                    { key: 'accel_b1_avg_efforts', label: t('load.accel_b1_avg_efforts'), unit: '' },
                                    { key: 'decel_b1_avg_efforts', label: t('load.decel_b1_avg_efforts'), unit: '' },
                                    { key: 'accel_decel_efforts', label: t('load.accel_decel_efforts'), unit: '' },
                                    { key: 'dive_load_min', label: t('load.dive_load_min'), unit: 'ua/min' },
                                    { key: 'avg_time_to_feet', label: t('load.avg_time_to_feet'), unit: 's' },
                                ].map(m => ({
                                    label: m.label || '', 
                                    unit: m.unit, 
                                    value: uniqueSessions.filter((s:any) => new Date(s.date) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).reduce((acc:number, s:any) => acc + (Number((s as any)[m.key]) || 0), 0)
                                })).map((metric, idx) => (
                                    <div key={idx} className="bg-primary/5/50 dark:bg-blue-900/10 p-3 rounded-xl border border-blue-100 dark:border-blue-800/30">
                                        <p className="text-lg font-black text-foreground">
                                            {metric.value}
                                            <span className="text-xs text-muted-foreground ml-1">{metric.unit}</span>
                                        </p>
                                        <p className="text-[9px] uppercase font-bold text-muted-foreground">{metric.label}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Medias */}
                        <div>
                            <h3 className="text-lg font-black text-foreground mb-4 uppercase tracking-tight text-emerald-600">📈 {t('load.averages')}</h3>
                            <div className="grid grid-cols-2 gap-3">
                                {!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? [
                                    { label: t('load.total_distance'), value: weeklyData.total_distance.avg, unit: 'm' },
                                    { label: t('load.dist_min'), value: weeklyData.total_distance_min.avg, unit: 'm/min' },
                                    { label: t('load.hsr_total'), value: weeklyData.hsr_total.avg, unit: 'm' },
                                    { label: t('load.hsr_21_24'), value: weeklyData.hsr_21_24.avg, unit: 'm' },
                                    { label: t('load.hsr_24_28'), value: weeklyData.hsr_24_28.avg, unit: 'm' },
                                    { label: t('load.hsr_plus_28'), value: weeklyData.hsr_plus_28.avg, unit: 'm' },
                                    { label: t('load.vmax'), value: weeklyData.max_speed.avg, unit: 'km/h' },
                                    { label: t('load.player_load'), value: weeklyData.player_load.avg, unit: 'ua' },
                                    { label: t('load.hmld'), value: weeklyData.hmld.avg, unit: 'm' },
                                    { label: t('load.accelerations'), value: weeklyData.accelerations.avg, unit: '' },
                                    { label: t('load.decelerations'), value: weeklyData.decelerations.avg, unit: '' },
                                    { label: t('load.red_zone_min'), value: weeklyData.red_zone.avg, unit: 'min' },
                                    { label: t('load.hsr_efforts'), value: weeklyData.hsr_efforts.avg, unit: '' },
                                    { label: t('load.hr_max'), value: weeklyData.hr_max.avg, unit: 'bpm' },
                                    { label: t('load.hr_max_percent'), value: weeklyData.hr_max_percent.avg, unit: '%' },
                                    { label: t('load.r_imbalance'), value: weeklyData.running_imbalance.avg, unit: '%' },
                                ].map((metric, idx) => (
                                    <div key={idx} className="bg-emerald-50/50 dark:bg-emerald-900/10 p-3 rounded-xl border border-emerald-100 dark:border-emerald-800/30">
                                        <p className="text-lg font-black text-foreground">
                                            {metric.value.toFixed(metric.unit === 'km/h' || metric.unit === 'm/min' ? 1 : 0)}
                                            <span className="text-xs text-muted-foreground ml-1">{metric.unit}</span>
                                        </p>
                                        <p className="text-[9px] uppercase font-bold text-muted-foreground">{metric.label}</p>
                                    </div>
                                )) : [
                                    { key: 'dive_count', label: t('load.dive_count'), unit: '' },
                                    { key: 'dive_left_count', label: t('load.dive_left'), unit: '' },
                                    { key: 'dive_right_count', label: t('load.dive_right'), unit: '' },
                                    { key: 'dive_center_count', label: t('load.dive_center'), unit: '' },
                                    { key: 'dive_load_left', label: t('load.dive_load_left'), unit: 'ua' },
                                    { key: 'dive_load_right', label: t('load.dive_load_right'), unit: 'ua' },
                                    { key: 'dive_load_center', label: t('load.dive_load_center'), unit: 'ua' },
                                    { key: 'impact_dive_load_left_high', label: t('load.impact_dive_load_left_high'), unit: 'ua' },
                                    { key: 'impact_dive_load_right_high', label: t('load.impact_dive_load_right_high'), unit: 'ua' },
                                    { key: 'total_jumps', label: t('load.total_jumps'), unit: '' },
                                    { key: 'ima_jump_count_high', label: t('load.ima_jump_count_high'), unit: '' },
                                    { key: 'accel_b1_avg_efforts', label: t('load.accel_b1_avg_efforts'), unit: '' },
                                    { key: 'decel_b1_avg_efforts', label: t('load.decel_b1_avg_efforts'), unit: '' },
                                    { key: 'accel_decel_efforts', label: t('load.accel_decel_efforts'), unit: '' },
                                    { key: 'dive_load_min', label: t('load.dive_load_min'), unit: 'ua/min' },
                                    { key: 'avg_time_to_feet', label: t('load.avg_time_to_feet'), unit: 's' },
                                ].map(m => {
                                    const validSessions = uniqueSessions.filter((s:any) => new Date(s.date) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
                                    const avg = validSessions.length > 0 ? (validSessions.reduce((acc:number, s:any) => acc + (Number((s as any)[m.key]) || 0), 0) / validSessions.length) : 0;
                                    return {
                                        label: m.label || '',
                                        unit: m.unit,
                                        value: avg
                                    }
                                }).map((metric, idx) => (
                                    <div key={idx} className="bg-emerald-50/50 dark:bg-emerald-900/10 p-3 rounded-xl border border-emerald-100 dark:border-emerald-800/30">
                                        <p className="text-lg font-black text-foreground">
                                            {Math.round(metric.value)}
                                            <span className="text-xs text-muted-foreground ml-1">{metric.unit}</span>
                                        </p>
                                        <p className="text-[9px] uppercase font-bold text-muted-foreground">{metric.label}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Sección: Valores Máximos Históricos - TODOS los parámetros */}
            <div className="card bg-card p-8 rounded-3xl shadow-lg border border-border">
                <h2 className="text-2xl font-black text-foreground uppercase tracking-tight mb-6 flex items-center gap-2">
                    <Gauge className="w-6 h-6 text-red-500" />
                    {t('load.max_values_historical')}
                </h2>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Partido */}
                    <div>
                        <h3 className="text-lg font-black text-foreground mb-4 uppercase tracking-tight text-red-600 flex items-center gap-2">
                            {t('load.match_icon')}
                        </h3>
                        <div className="space-y-2">
                            {(!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? [
                                { label: t('load.total_distance'), key: 'total_distance', unit: 'm' },
                                { label: t('load.dist_min'), key: 'total_distance_min', unit: 'm/min' },
                                { label: t('load.hsr_total'), key: 'hsr_total', unit: 'm' },
                                { label: t('load.hsr_21_24'), key: 'hsr_21_24', unit: 'm' },
                                { label: t('load.hsr_24_28'), key: 'hsr_24_28', unit: 'm' },
                                { label: t('load.hsr_plus_28'), key: 'hsr_plus_28', unit: 'm' },
                                { label: t('load.max_speed'), key: 'max_speed', unit: 'km/h' },
                                { label: t('load.player_load'), key: 'player_load', unit: 'ua' },
                                { label: t('load.hmld'), key: 'hmld', unit: 'm' },
                                { label: t('load.accelerations'), key: 'accelerations', unit: '' },
                                { label: t('load.decelerations'), key: 'decelerations', unit: '' },
                                { label: t('load.red_zone_min'), key: 'red_zone', unit: 'min' },
                                { label: t('load.hsr_efforts'), key: 'hsr_efforts', unit: '' },
                                { label: t('load.hr_max'), key: 'hr_max', unit: 'bpm' },
                                { label: t('load.hr_max_percent'), key: 'hr_max_percent', unit: '%' },
                                { label: `${t('load.r_imbalance')} (${t('load.averages').toLowerCase()})`, key: 'running_imbalance', unit: '%' },
                            ] : [
                                    { key: 'dive_count', label: t('load.dive_count'), unit: '' },
                                    { key: 'dive_left_count', label: t('load.dive_left'), unit: '' },
                                    { key: 'dive_right_count', label: t('load.dive_right'), unit: '' },
                                    { key: 'dive_center_count', label: t('load.dive_center'), unit: '' },
                                    { key: 'dive_load_left', label: t('load.dive_load_left'), unit: 'ua' },
                                    { key: 'dive_load_right', label: t('load.dive_load_right'), unit: 'ua' },
                                    { key: 'dive_load_center', label: t('load.dive_load_center'), unit: 'ua' },
                                    { key: 'impact_dive_load_left_high', label: t('load.impact_dive_load_left_high'), unit: 'ua' },
                                    { key: 'impact_dive_load_right_high', label: t('load.impact_dive_load_right_high'), unit: 'ua' },
                                    { key: 'total_jumps', label: t('load.total_jumps'), unit: '' },
                                    { key: 'ima_jump_count_high', label: t('load.ima_jump_count_high'), unit: '' },
                                    { key: 'accel_b1_avg_efforts', label: t('load.accel_b1_avg_efforts'), unit: '' },
                                    { key: 'decel_b1_avg_efforts', label: t('load.decel_b1_avg_efforts'), unit: '' },
                                    { key: 'accel_decel_efforts', label: t('load.accel_decel_efforts'), unit: '' },
                                    { key: 'dive_load_min', label: t('load.dive_load_min'), unit: 'ua/min' },
                                    { key: 'avg_time_to_feet', label: t('load.avg_time_to_feet'), unit: 's' },
                            ]).map((metric, idx) => (
                                <div key={idx} className="bg-red-50/50 dark:bg-red-900/10 p-3 rounded-xl border border-red-100 dark:border-red-800/30 flex justify-between items-center">
                                    <div>
                                        <p className="text-xs font-bold text-muted-foreground uppercase">{metric.label}</p>
                                        <p className="text-xl font-black text-foreground">
                                            {maxValues.match[metric.key] ? (metric.key === 'running_imbalance' && maxValues.match[metric.key].value > 100
                                                ? maxValues.match[metric.key].value / 100
                                                : maxValues.match[metric.key].value).toFixed(metric.unit === 'km/h' || metric.unit === 'm/min' || metric.key === 'running_imbalance' ? 1 : 0) : 0}
                                            <span className="text-xs text-muted-foreground ml-1">{metric.unit}</span>
                                        </p>
                                    </div>
                                    {maxValues.match[metric.key] && maxValues.match[metric.key].date && (
                                        <p className="text-xs text-muted-foreground font-medium">
                                            {new Date(maxValues.match[metric.key].date).toLocaleDateString(currentLocaleStr, { day: '2-digit', month: 'short' })}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Entrenamiento */}
                    <div>
                        <h3 className="text-lg font-black text-foreground mb-4 uppercase tracking-tight text-primary flex items-center gap-2">
                            {t('load.training_icon')}
                        </h3>
                        <div className="space-y-2">
                            {(!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? [
                                { label: t('load.total_distance'), key: 'total_distance', unit: 'm' },
                                { label: t('load.dist_min'), key: 'total_distance_min', unit: 'm/min' },
                                { label: t('load.hsr_total'), key: 'hsr_total', unit: 'm' },
                                { label: t('load.hsr_21_24'), key: 'hsr_21_24', unit: 'm' },
                                { label: t('load.hsr_24_28'), key: 'hsr_24_28', unit: 'm' },
                                { label: t('load.hsr_plus_28'), key: 'hsr_plus_28', unit: 'm' },
                                { label: t('load.max_speed'), key: 'max_speed', unit: 'km/h' },
                                { label: t('load.player_load'), key: 'player_load', unit: 'ua' },
                                { label: t('load.hmld'), key: 'hmld', unit: 'm' },
                                { label: t('load.accelerations'), key: 'accelerations', unit: '' },
                                { label: t('load.decelerations'), key: 'decelerations', unit: '' },
                                { label: t('load.red_zone_min'), key: 'red_zone', unit: 'min' },
                                { label: t('load.hsr_efforts'), key: 'hsr_efforts', unit: '' },
                                { label: t('load.hr_max'), key: 'hr_max', unit: 'bpm' },
                                { label: t('load.hr_max_percent'), key: 'hr_max_percent', unit: '%' },
                                { label: `${t('load.r_imbalance')} (${t('load.averages').toLowerCase()})`, key: 'running_imbalance', unit: '%' },
                            ] : [
                                    { key: 'dive_count', label: t('load.dive_count'), unit: '' },
                                    { key: 'dive_left_count', label: t('load.dive_left'), unit: '' },
                                    { key: 'dive_right_count', label: t('load.dive_right'), unit: '' },
                                    { key: 'dive_center_count', label: t('load.dive_center'), unit: '' },
                                    { key: 'dive_load_left', label: t('load.dive_load_left'), unit: 'ua' },
                                    { key: 'dive_load_right', label: t('load.dive_load_right'), unit: 'ua' },
                                    { key: 'dive_load_center', label: t('load.dive_load_center'), unit: 'ua' },
                                    { key: 'impact_dive_load_left_high', label: t('load.impact_dive_load_left_high'), unit: 'ua' },
                                    { key: 'impact_dive_load_right_high', label: t('load.impact_dive_load_right_high'), unit: 'ua' },
                                    { key: 'total_jumps', label: t('load.total_jumps'), unit: '' },
                                    { key: 'ima_jump_count_high', label: t('load.ima_jump_count_high'), unit: '' },
                                    { key: 'accel_b1_avg_efforts', label: t('load.accel_b1_avg_efforts'), unit: '' },
                                    { key: 'decel_b1_avg_efforts', label: t('load.decel_b1_avg_efforts'), unit: '' },
                                    { key: 'accel_decel_efforts', label: t('load.accel_decel_efforts'), unit: '' },
                                    { key: 'dive_load_min', label: t('load.dive_load_min'), unit: 'ua/min' },
                                    { key: 'avg_time_to_feet', label: t('load.avg_time_to_feet'), unit: 's' },
                            ]).map((metric, idx) => (
                                <div key={idx} className="bg-primary/5/50 dark:bg-blue-900/10 p-3 rounded-xl border border-blue-100 dark:border-blue-800/30 flex justify-between items-center">
                                    <div>
                                        <p className="text-xs font-bold text-muted-foreground uppercase">{metric.label}</p>
                                        <p className="text-xl font-black text-foreground">
                                            {maxValues.training[metric.key] ? (metric.key === 'running_imbalance' && maxValues.training[metric.key].value > 100
                                                ? maxValues.training[metric.key].value / 100
                                                : maxValues.training[metric.key].value).toFixed(metric.unit === 'km/h' || metric.unit === 'm/min' || metric.key === 'running_imbalance' ? 1 : 0) : 0}
                                            <span className="text-xs text-muted-foreground ml-1">{metric.unit}</span>
                                        </p>
                                    </div>
                                    {maxValues.training[metric.key] && maxValues.training[metric.key].date && (
                                        <p className="text-xs text-muted-foreground font-medium">
                                            {new Date(maxValues.training[metric.key].date).toLocaleDateString(currentLocaleStr, { day: '2-digit', month: 'short' })}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
