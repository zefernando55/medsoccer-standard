'use client'

import { useState, useMemo, useEffect } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import Image from 'next/image'
import { getPermissions } from '@/lib/permissions'
import { getThumbnailUrl } from '@/lib/utils/media'
import { Activity, Stethoscope, Dumbbell, Calendar, Clock, AlertTriangle, ArrowRight, User, TrendingUp, TrendingDown, ShieldCheck, Heart, Upload, AlertCircle, Gauge, Utensils, FlaskConical, FileText, Shield, MoveUp } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { format, parseISO, subDays, startOfDay } from 'date-fns'
import { calculateEWMA } from '@/lib/utils/load-calculations'

interface PlayerDetailClientProps {
    injuries: any[]
    treatments: any[]
    sessions: any[]
    wellnessLogs: any[]
    rpeLogs: any[]
    externalLoad: any[]
    valdTests: any[]
    consultations?: any[]
    analytics?: any[]
    cpkData?: any[]
    supplements?: any[]
    menuData?: any
    userRole?: string
    currentUserId?: string
    playerUserId?: string
    player?: any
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
    analytics = [],
    cpkData = [],
    supplements = [],
    menuData,
    userRole = 'jugador',
    currentUserId,
    playerUserId,
    player
}: PlayerDetailClientProps) {
    const { t } = useI18n()
    const searchParams = useSearchParams()
    const [mounted, setMounted] = useState(false)
    const [activeTab, setActiveTab] = useState<'injuries' | 'treatments' | 'readaptation' | 'prevention' | 'nutrition' | 'load' | 'gps' | 'vald' | 'consultations' | 'analytics' | 'cpk'>('injuries')

    useEffect(() => {
        setMounted(true)
    }, [])

    const processedExternalLoad = useMemo(() => {
        return externalLoad.map(log => ({
            ...log,
            dive_load_total: (Number(log.dive_load_left) || 0) + (Number(log.dive_load_right) || 0) + (Number(log.dive_load_center) || 0)
        }))
    }, [externalLoad])

    useEffect(() => {
        const tab = searchParams.get('tab')
        if (tab && ['injuries', 'treatments', 'readaptation', 'prevention', 'nutrition', 'load', 'gps', 'vald', 'consultations', 'analytics', 'cpk'].includes(tab)) {
            setActiveTab(tab as any)
        }
    }, [searchParams])

    const GPS_METRICS = [
        { id: 'total_distance', label: t('load.total_distance'), unit: 'm' },
        { id: 'hsr_total', label: t('load.hsr_total'), unit: 'm' },
        { id: 'total_distance_min', label: t('load.dist_min'), unit: '' },
        { id: 'max_speed', label: t('load.vmax'), unit: 'km/h' },
        { id: 'player_load', label: t('load.player_load'), unit: 'ua' },
        { id: 'hmld', label: t('load.hmld'), unit: 'm' },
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

    const [selectedMetric, setSelectedMetric] = useState<'max' | 'avg' | 'rfd' | 'impulse'>('max')

    const getUnit = (test: any) => {
        if (!test) return 'N'
        const type = (test.test_type || '').toUpperCase()
        const movement = (test.movement || '').toUpperCase()
        const device = (test.device || '').toUpperCase()
        const isForceMove = movement.includes('FLEXI') || movement.includes('EXTEN') || movement.includes('FORCE') || movement.includes('STRENGTH') ||
            movement.includes('PLANTAR') || movement.includes('ADDUCT') || movement.includes('ABDUCT') || movement.includes('ROTAT') || movement.includes('SQUEEZE')

        // Jump tests (CMJ, SJ, etc) are always cm for the 'max' metric (height)
        if (selectedMetric === 'max' && (type === 'JUMP' || ['CMJ', 'SJ', 'ABALAKOV', 'ABCMJ', 'SLDJ', 'DJ', 'DROP'].some(m => movement.includes(m)))) {
            return 'cm'
        }

        // ROM or Mobility tests are always degrees for the 'max' metric, UNLESS it's a flexion/extension test (forced to Strength)
        if (selectedMetric === 'max' && !isForceMove && (type === 'ROM' || (device === 'DYNAMO' && movement.includes('ROM')))) {
            return '°'
        }

        if (selectedMetric === 'rfd') return 'N/s'
        if (selectedMetric === 'impulse') return 'N·s'

        return 'N'
    }

    const VALD_METRICS = [
        { id: 'max', label: 'Pico / Max', key_l: 'left_value', key_r: 'right_value' },
        { id: 'avg', label: 'Media', key_l: 'left_avg', key_r: 'right_avg' },
        { id: 'rfd', label: 'RFD', key_l: 'left_rfd', key_r: 'right_rfd' },
        { id: 'impulse', label: 'Impulso', key_l: 'left_impulse', key_r: 'right_impulse' },
    ]

    const getMetricLabel = (test?: any) => {
        if (selectedMetric !== 'max') return VALD_METRICS.find(m => m.id === selectedMetric)?.label || ''
        if (!test) return 'Pico / Max'
        const type = (test.test_type || '').toUpperCase()
        const move = (test.movement || '').toUpperCase()
        if (type === 'JUMP' || ['CMJ', 'SJ', 'ABALAKOV', 'ABCMJ', 'SLDJ', 'DJ', 'DROP'].some(m => move.includes(m))) return 'Altura Salto'
        if (type === 'ROM' || move.includes('ROM')) return 'Movilidad'
        return 'Pico / Máximo'
    }

    const dailyData = useMemo(() => {
        // 1. Group all available data by date
        const dataByDate: Record<string, { sessions: any[], wellness?: any }> = {}

        // Helper to normalize date to YYYY-MM-DD string
        const normalizeDate = (dateStr: any) => {
            if (!dateStr) return null
            try {
                const datePart = typeof dateStr === 'string' && dateStr.includes('T')
                    ? dateStr.split('T')[0]
                    : dateStr;
                return format(parseISO(datePart.toString()), 'yyyy-MM-dd')
            } catch (e) {
                return typeof dateStr === 'string' ? dateStr.substring(0, 10) : null
            }
        }

        // Add sessions from table
        sessions.forEach(s => {
            const date = normalizeDate(s.session_date)
            if (!date) return
            if (!dataByDate[date]) dataByDate[date] = { sessions: [] }

            const time = (s.session_time || '10:00').substring(0, 5)
            const objective = (s.objective || 'Sin objetivo').trim()

            const exists = dataByDate[date].sessions.some((ex: any) =>
                (ex.time || '').substring(0, 5) === time &&
                (ex.objective || 'Sin objetivo').trim() === objective
            )

            if (!exists) {
                dataByDate[date].sessions.push({
                    time,
                    rpe: s.rpe || 0,
                    duration: s.duration_minutes || 0,
                    type: s.session_type,
                    objective: s.objective
                })
            }
        })

        // Add RPE logs (team sessions)
        rpeLogs.forEach(l => {
            // Use event_date from calendar_events if available, otherwise fallback to created_at
            const rawDate = l.calendar_events?.event_date || l.created_at
            const date = normalizeDate(rawDate)
            if (!date) return
            if (!dataByDate[date]) dataByDate[date] = { sessions: [] }

            // Fix: Use joined duration from calendar_events
            const eventDuration = l.calendar_events?.duration || (l.session_type === 'match' ? 90 : 60);
            const eventTimeLong = l.calendar_events?.event_time || l.created_at.substring(11, 16);

            const time = eventTimeLong.substring(0, 5)
            const objective = (l.calendar_events?.title || 'Sesión Grupal').trim()

            const exists = dataByDate[date].sessions.some((ex: any) =>
                (ex.time || '').substring(0, 5) === time &&
                (ex.objective || 'Sin objetivo').trim() === objective
            )

            if (!exists) {
                dataByDate[date].sessions.push({
                    time,
                    rpe: l.rpe_value || 0,
                    duration: eventDuration,
                    type: 'group',
                    objective
                })
            }
        })

        // Add Wellness
        wellnessLogs.forEach(w => {
            const date = normalizeDate(w.log_date)
            if (!date) return
            if (!dataByDate[date]) dataByDate[date] = { sessions: [] }
            dataByDate[date].wellness = w
        })

        // 2. Calculate daily load (RPE * Duration)
        const loadMap: Record<string, number> = {}
        Object.keys(dataByDate).forEach(date => {
            loadMap[date] = dataByDate[date].sessions.reduce((sum: number, s: any) => sum + (s.rpe * s.duration), 0)
        })

        // 3. Generate a continuous 90-day time series for stable EWMA calculation
        const historicalLoads: { date: string, load: number }[] = []
        const today = startOfDay(new Date())
        for (let i = 90; i >= 0; i--) {
            const d = subDays(today, i)
            const dStr = format(d, 'yyyy-MM-dd')
            historicalLoads.push({
                date: dStr,
                load: loadMap[dStr] || 0
            })
        }

        const allDates = Object.keys(dataByDate).sort((a, b) => b.localeCompare(a))

        // 4. Calculate metrics for each day
        return allDates.map(date => {
            const dayInfo = dataByDate[date]
            const ewmaResult = calculateEWMA(historicalLoads, date)
            const ratio = ewmaResult.ratio

            // Wellness Avg
            let wellnessAvg = 0
            if (dayInfo.wellness) {
                const w = dayInfo.wellness
                const sleep = Number(w.sleep_quality) || 0
                const stress = Number(w.stress_level) || 0
                const fatigue = Number(w.fatigue_level) || 0
                const pain = Number(w.pain_level) || 0
                const mood = Number(w.mood_level) || 3
                wellnessAvg = (sleep + (6 - stress) + (6 - fatigue) + (6 - pain) + mood) / 5
            }

            return {
                date,
                sessions: dayInfo.sessions.sort((a: any, b: any) => (a.time || '').localeCompare(b.time || '')),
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

        const matches = externalLoad.filter(l => l.session_type === 'match')
        const trainings = externalLoad.filter(l => l.session_type === 'training')

        const getMetricsMax = (records: any[]) => ({
            total_distance: records.length > 0 ? Math.max(...records.map(l => Number(l.total_distance) || 0)) : 0,
            max_speed: records.length > 0 ? Math.max(...records.map(l => Number(l.max_speed) || 0)) : 0,
            hsr_total: records.length > 0 ? Math.max(...records.map(l => Number(l.hsr_total) || 0)) : 0,
            hmld: records.length > 0 ? Math.max(...records.map(l => Number(l.hmld) || 0)) : 0,
        })

        return {
            last7d: calculateAvg(7),
            last30d: calculateAvg(30),
            matchMax: getMetricsMax(matches),
            trainingMax: getMetricsMax(trainings),
            allTimeMax: getMetricsMax(externalLoad)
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
                    { id: 'injuries', label: t('players.tabs.injuries'), icon: Activity, visible: userRole !== 'nutricionista' },
                    { id: 'treatments', label: t('players.tabs.treatments'), icon: Stethoscope, visible: userRole !== 'nutricionista' },
                    {
                        id: 'nutrition',
                        label: t('players.tabs.nutrition') || 'Nutrición',
                        icon: Utensils,
                        visible: ['nutricionista', 'medico', 'admin', 'owner', 'superadmin'].includes(userRole || '') || (currentUserId === playerUserId)
                    },
                    { id: 'readaptation', label: t('players.tabs.readaptation'), icon: Dumbbell, visible: true },
                    { id: 'prevention', label: t('players.tabs.prevention'), icon: Activity, visible: true },
                    { id: 'consultations', label: t('players.tabs.consultations'), icon: ShieldCheck, visible: ['medico', 'admin', 'owner', 'superadmin'].includes(userRole || '') || (currentUserId === playerUserId) },
                    { id: 'analytics', label: 'Analíticas', icon: FlaskConical, visible: ['medico', 'admin', 'owner', 'superadmin'].includes(userRole || '') || (currentUserId === playerUserId) },
                    { id: 'cpk', label: 'CPK', icon: TrendingUp, visible: ['medico', 'admin', 'owner', 'superadmin'].includes(userRole || '') || (currentUserId === playerUserId) },
                    { id: 'load', label: t('players.tabs.internal_load'), icon: TrendingUp, visible: true },
                    { id: 'gps', label: t('players.tabs.external_load'), icon: Activity, visible: true },
                    { id: 'vald', label: t('assessments.vald_hub'), icon: Gauge, visible: true },
                ]
                    .filter(t => t.visible).map((tab: any) => (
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
                {activeTab === 'nutrition' && (
                    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {/* Supplements Section */}
                        <div className="space-y-4">
                            <h3 className="text-lg font-black text-foreground flex items-center gap-2">
                                <Utensils className="w-5 h-5 text-primary" />
                                {t('nutrition.label_supplements')}
                            </h3>

                            {supplements.length === 0 ? (
                                <div className="text-center py-10 bg-card rounded-2xl border border-dashed border-border text-muted-foreground">
                                    <p className="text-sm">No hay suplementos programados.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {supplements.map((sup: any) => (
                                        <div key={sup.id} className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-start gap-4">
                                            <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center flex-shrink-0">
                                                <Utensils className="w-5 h-5 text-orange-500" />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-foreground">{sup.name}</h4>
                                                <div className="flex flex-wrap gap-2 mt-2">
                                                    <span className="text-[10px] font-bold bg-muted px-2 py-1 rounded-lg text-muted-foreground uppercase">{sup.time_of_day}</span>
                                                    <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-1 rounded-lg uppercase">{sup.dosage}</span>
                                                </div>
                                                {sup.notes && <p className="text-xs text-muted-foreground mt-2 italic">"{sup.notes}"</p>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Menu Section */}
                        <div className="space-y-4 pt-4 border-t border-border/50">
                            <h3 className="text-lg font-black text-foreground flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-primary" />
                                {t('nutrition.label_menus')}
                            </h3>

                            {!menuData ? (
                                <div className="text-center py-10 bg-card rounded-2xl border border-dashed border-border text-muted-foreground">
                                    <p className="text-sm">No hay menú activo asignado.</p>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    <div className="bg-primary/5 border border-primary/20 p-4 rounded-xl flex items-center justify-between">
                                        <span className="font-bold text-primary">{menuData.menu.title || 'Menú Actual'}</span>
                                        <span className="text-xs font-semibold bg-white px-2 py-1 rounded-lg text-primary shadow-sm">
                                            Semana {menuData.menu.week_start_date}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                        {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((dayName, index) => {
                                            // Calculate actual date for this day of the week
                                            const menuStartDate = new Date(menuData.menu.week_start_date)
                                            const currentDate = new Date(menuStartDate)
                                            currentDate.setDate(menuStartDate.getDate() + index)
                                            const dateStr = currentDate.toISOString().split('T')[0]

                                            const lunchSelection = menuData.selections.find((s: any) => s.date === dateStr && s.meal_type === 'lunch')

                                            const dinnerSelection = menuData.selections.find((s: any) => s.date === dateStr && s.meal_type === 'dinner')

                                            // Helper to get option name from the daily_menu_options JSON
                                            const getOptionName = (sel: any, meal: 'lunch' | 'dinner') => {
                                                if (!sel) return null
                                                // Find the daily_menu_options row for this day and meal
                                                const dayOptions = menuData.options.find((o: any) => o.day_of_week === index && o.meal_type === meal)
                                                if (!dayOptions || !dayOptions.options) return '?'

                                                // Find the specific dish in the options array
                                                const dishObj = Array.isArray(dayOptions.options)
                                                    ? (dayOptions.options as any[]).find((d: any) => d.id === sel.option_id)
                                                    : null

                                                return dishObj ? dishObj.name : '?'
                                            }

                                            return (
                                                <div key={dayName} className="bg-card border border-border rounded-2xl overflow-hidden flex flex-col">
                                                    <div className="bg-muted/30 p-3 border-b border-border text-center">
                                                        <span className="text-xs font-black uppercase text-muted-foreground">{dayName}</span>
                                                        <p className="text-[8px] font-bold text-muted-foreground/50">{dateStr}</p>
                                                    </div>
                                                    <div className="p-4 space-y-4 flex-1">
                                                        <div>
                                                            <span className="text-[10px] font-bold text-orange-500 uppercase block mb-1">Almuerzo</span>
                                                            <p className={`text-sm font-medium ${lunchSelection ? 'text-foreground' : 'text-muted-foreground italic'}`}>
                                                                {getOptionName(lunchSelection, 'lunch') || 'No seleccionado'}
                                                            </p>
                                                        </div>
                                                        <div className="border-t border-dashed border-border pt-2">
                                                            <span className="text-[10px] font-bold text-indigo-500 uppercase block mb-1">Cena</span>
                                                            <p className={`text-sm font-medium ${dinnerSelection ? 'text-foreground' : 'text-muted-foreground italic'}`}>
                                                                {getOptionName(dinnerSelection, 'dinner') || 'No seleccionado'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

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
                                    <th className="px-4 py-2">{t('load.wellness')}</th>
                                    <th className="px-4 py-2">{t('load.sessions_title')}</th>
                                    <th className="px-4 py-2 text-center">ACWR</th>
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
                                {t('load.no_data')}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'gps' && (
                    <div className="space-y-6">
                        {externalLoad.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                                <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                {t('load.no_gps_data')}
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {(!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? [
                                        { label: t('load.gym_load_7d'), value: sessions.filter(s => new Date(s.session_date) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).reduce((sum, s) => sum + (Number(s.gym_volume) || 0), 0), unit: 'kg', icon: Dumbbell },
                                        {
                                            label: t('load.dist_avg_7d'),
                                            value: gpsStats?.last7d?.avgs.total_distance || 0,
                                            unit: 'm',
                                            secondary: gpsStats?.matchMax.total_distance > 0 ? (
                                                <div className="flex justify-between items-center text-[8px] mt-1 space-x-2">
                                                    <span className="text-rose-500 font-black">MATCH: {gpsStats.matchMax.total_distance.toFixed(0)}m</span>
                                                    <span className="text-slate-400 font-bold">ENT: {gpsStats.trainingMax.total_distance.toFixed(0)}m</span>
                                                </div>
                                            ) : `${t('load.max')}: ${gpsStats?.allTimeMax.total_distance.toFixed(0)}m`
                                        },
                                        {
                                            label: t('load.hsr_avg_7d'),
                                            value: gpsStats?.last7d?.avgs.hsr_total || 0,
                                            unit: 'm',
                                            secondary: gpsStats?.matchMax.hsr_total > 0 ? (
                                                <div className="flex justify-between items-center text-[8px] mt-1 space-x-2">
                                                    <span className="text-rose-500 font-black">MATCH: {gpsStats.matchMax.hsr_total.toFixed(0)}m</span>
                                                    <span className="text-slate-400 font-bold">ENT: {gpsStats.trainingMax.hsr_total.toFixed(0)}m</span>
                                                </div>
                                            ) : `${t('load.max')}: ${gpsStats?.allTimeMax.hsr_total.toFixed(0)}m`
                                        },
                                        {
                                            label: t('load.intensity_avg_7d'),
                                            value: gpsStats?.last7d?.avgs.total_distance_min || 0,
                                            unit: 'm/min',
                                            secondary: gpsStats?.matchMax.max_speed > 0 ? (
                                                <div className="flex justify-between items-center text-[8px] mt-1">
                                                    <span className="text-rose-600 font-black">VMAX: {gpsStats.matchMax.max_speed.toFixed(1)} km/h</span>
                                                </div>
                                            ) : null
                                        },
                                    ] : []).map((stat, i) => (
                                        <div key={i} className="bg-card p-5 rounded-2xl border border-border shadow-sm flex flex-col justify-between">
                                            <div>
                                                <div className="flex items-center gap-2 mb-1">
                                                    {stat.icon && <stat.icon className="w-3 h-3 text-primary" />}
                                                    <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">{stat.label}</p>
                                                </div>
                                                <p className="text-2xl font-black text-slate-900 leading-none">
                                                    {stat.value > 0 ? (mounted ? stat.value.toLocaleString() : stat.value) : '-'} <span className="text-sm text-slate-400 font-medium">{stat.unit}</span>
                                                </p>
                                            </div>
                                            {typeof stat.secondary === 'string' ? (
                                                <p className="text-[9px] text-slate-400 mt-1 font-medium">{stat.secondary}</p>
                                            ) : stat.secondary}
                                        </div>
                                    ))}
                                </div>

                                {/* Goalkeeper Specific Summary */}
                                {(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) && (
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                                        <div className="bg-slate-900 rounded-2xl p-5 shadow-lg text-white">
                                            <div className="flex items-center gap-2 mb-1">
                                                <Shield className="w-3 h-3 text-emerald-400" />
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('load.dive_count')}</p>
                                            </div>
                                            <span className="text-2xl font-black">{externalLoad.length > 0 ? Math.round(externalLoad.reduce((acc, l) => acc + (Number(l.dive_count) || 0), 0) / externalLoad.length) : 0}</span>
                                            <span className="text-[10px] font-bold text-slate-500 ml-1">avg</span>
                                        </div>
                                        <div className="bg-slate-900 rounded-2xl p-5 shadow-lg text-white">
                                            <div className="flex items-center gap-2 mb-1">
                                                <Activity className="w-3 h-3 text-blue-400" />
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Dive Load</p>
                                            </div>
                                            <span className="text-2xl font-black text-blue-400">{externalLoad.length > 0 ? Math.round(externalLoad.reduce((acc, l) => acc + (Number(l.dive_load_left || 0) + Number(l.dive_load_right || 0) + Number(l.dive_load_center || 0)), 0) / externalLoad.length) : 0}</span>
                                            <span className="text-[10px] font-bold text-slate-500 ml-1">avg</span>
                                        </div>
                                        <div className="bg-slate-900 rounded-2xl p-5 shadow-lg text-white">
                                            <div className="flex items-center gap-2 mb-1">
                                                <MoveUp className="w-3 h-3 text-emerald-400" />
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('load.total_jumps')}</p>
                                            </div>
                                            <span className="text-2xl font-black text-emerald-400">{externalLoad.length > 0 ? Math.round(externalLoad.reduce((acc, l) => acc + (Number(l.total_jumps) || 0), 0) / externalLoad.length) : 0}</span>
                                            <span className="text-[10px] font-bold text-slate-500 ml-1">avg</span>
                                        </div>
                                        <div className="bg-slate-900 rounded-2xl p-5 shadow-lg text-white">
                                            <div className="flex items-center gap-2 mb-1">
                                                <TrendingUp className="w-3 h-3 text-red-400" />
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Specific Efforts</p>
                                            </div>
                                            <span className="text-2xl font-black text-yellow-400">{externalLoad.length > 0 ? Math.round(externalLoad.reduce((acc, l) => acc + (Number(l.accel_decel_efforts) || 0), 0) / externalLoad.length) : 0}</span>
                                            <span className="text-[10px] font-bold text-slate-500 ml-1">avg</span>
                                        </div>
                                    </div>
                                )}

                                {/* Main Chart: HSR Stacked Breakdown */}
                                <div className="bg-card p-6 rounded-xl border border-border shadow-sm h-80">
                                    <h3 className="font-bold text-foreground mb-4">{t('load.hsr_profile')}</h3>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={[...processedExternalLoad].reverse()}>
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
                                            {!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? (
                                                <>
                                                    <Bar dataKey="hsr_21_24" name="21-24 km/h" fill="#FCD34D" stackId="key" radius={[0, 0, 0, 0]} />
                                                    <Bar dataKey="hsr_24_28" name="24-28 km/h" fill="#F59E0B" stackId="key" radius={[0, 0, 0, 0]} />
                                                    <Bar dataKey="hsr_plus_28" name=">28 km/h" fill="#EF4444" stackId="key" radius={[4, 4, 0, 0]} />
                                                </>
                                            ) : (
                                                <>
                                                    <Bar dataKey="dive_left_count" name={t('load.dive_left')} fill="#3B82F6" stackId="key" radius={[0, 0, 0, 0]} />
                                                    <Bar dataKey="dive_center_count" name={t('load.dive_center')} fill="#94A3B8" stackId="key" radius={[0, 0, 0, 0]} />
                                                    <Bar dataKey="dive_right_count" name={t('load.dive_right')} fill="#1D4ED8" stackId="key" radius={[4, 4, 0, 0]} />
                                                </>
                                            )}
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Second Chart: Mechanical vs Heart Rate */}
                                <div className="bg-card p-6 rounded-xl border border-border shadow-sm h-80">
                                    <h3 className="font-bold text-foreground mb-4">Carga Mecánica & Fisiológica</h3>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={[...processedExternalLoad].reverse()}>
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
                                            {!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? (
                                                <>
                                                    <Line yAxisId="left" type="monotone" dataKey="hmld" name="HMLD (m)" stroke="#3B82F6" strokeWidth={3} dot={{ r: 4 }} />
                                                    <Line yAxisId="right" type="monotone" dataKey="red_zone" name={`${t('load.red_zone')} (min)`} stroke="#EF4444" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />
                                                </>
                                            ) : (
                                                <>
                                                    <Line yAxisId="left" type="monotone" dataKey="dive_load_total" name={t('load.dive_load_total')} stroke="#3B82F6" strokeWidth={3} dot={{ r: 4 }} />
                                                    <Line yAxisId="right" type="monotone" dataKey="accel_decel_efforts" name={t('load.accel_decel_efforts')} stroke="#F59E0B" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />
                                                </>
                                            )}
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Detailed History Table */}
                                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mt-6">
                                    <div className="p-4 border-b border-border bg-muted/40">
                                        <h3 className="text-sm font-bold text-foreground">{t('load.detailed_history')}</h3>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-[11px]">
                                            <thead>
                                                <tr className="bg-muted/20 text-muted-foreground uppercase font-bold border-b border-border">
                                                    <th className="p-4">{t('common.date')}</th>
                                                    <th className="p-4">{t('common.type')}</th>
                                                    <th className="p-4">{t('players.metrics.gym_volume')} (kg)</th>
                                                    {!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? (
                                                        <>
                                                            <th className="p-4">{t('load.total_distance')} (m)</th>
                                                            <th className="p-4">{t('load.dist_min')}</th>
                                                            <th className="p-4">{t('load.hsr_total')}</th>
                                                            <th className="p-4">{t('load.vmax')}</th>
                                                            <th className="p-4">{t('load.player_load')}</th>
                                                            <th className="p-4">{t('load.hmld')}</th>
                                                            <th className="p-4">{t('load.acc_label')}/{t('load.dec_label')}</th>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <th className="p-4">{t('load.dive_count')}</th>
                                                            <th className="p-4">{t('load.dive_left')}</th>
                                                            <th className="p-4">{t('load.dive_right')}</th>
                                                            <th className="p-4">{t('load.dive_center')}</th>
                                                            <th className="p-4">{t('load.dive_load_left')}</th>
                                                            <th className="p-4">{t('load.dive_load_right')}</th>
                                                            <th className="p-4">{t('load.dive_load_center')}</th>
                                                            <th className="p-4">{t('load.impact_dive_load_left_high')}</th>
                                                            <th className="p-4">{t('load.impact_dive_load_right_high')}</th>
                                                            <th className="p-4">{t('load.total_jumps')}</th>
                                                            <th className="p-4">{t('load.ima_jump_count_high')}</th>
                                                            <th className="p-4">{t('load.accel_b1_avg_efforts')}</th>
                                                            <th className="p-4">{t('load.decel_b1_avg_efforts')}</th>
                                                            <th className="p-4">{t('load.accel_decel_efforts')}</th>
                                                            <th className="p-4">{t('load.dive_load_min')}</th>
                                                            <th className="p-4">{t('load.avg_time_to_feet')}</th>
                                                        </>
                                                    )}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {externalLoad.map((log, i) => (
                                                    <tr key={i} className={`hover:bg-muted/30 transition-colors ${log.session_type === 'match' ? 'bg-rose-50/30' : ''}`}>
                                                        <td className="p-4 font-bold text-foreground">
                                                            {mounted ? new Date(log.date).toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) : log.date}
                                                            {log.session_type === 'match' && <span className="ml-2 inline-block px-1 rounded bg-rose-500 text-[8px] text-white font-black uppercase">Match</span>}
                                                        </td>
                                                        <td className="p-4 flex items-center gap-2">
                                                            <span className={`text-muted-foreground whitespace-nowrap font-bold ${log.session_type === 'match' ? 'text-rose-600' : ''}`}>
                                                                {log.session_type === 'match' ? 'PARTIDO' : 'ENTRENAMIENTO'}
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
                                                        {!(player?.position?.toLowerCase().includes('portero') || player?.position?.toLowerCase().includes('goalkeeper')) ? (
                                                            <>
                                                                <td className="p-4 font-black text-foreground">{(Number(log.total_distance) || 0).toFixed(0)}</td>
                                                                <td className="p-4 font-semibold text-primary/50">{(Number(log.total_distance_min) || 0).toFixed(1)}</td>
                                                                <td className="p-4">
                                                                    <div className="flex flex-col">
                                                                        <span className="font-bold text-orange-600">{(Number(log.hsr_total) || 0).toFixed(0)}</span>
                                                                        <span className="text-[9px] text-slate-400">{(Number(log.hsr_efforts) || 0)} {t('load.efforts')}</span>
                                                                    </div>
                                                                </td>
                                                                <td className="p-4 font-bold text-red-600">{(Number(log.max_speed) || 0).toFixed(1)}</td>
                                                                <td className="p-4">{(Number(log.player_load) || 0).toFixed(1)}</td>
                                                                <td className="p-4">{(Number(log.hmld) || 0).toFixed(0)}</td>
                                                                <td className="p-4">
                                                                    <span className="text-green-600">+{log.accelerations || 0}</span> / <span className="text-red-500">-{log.decelerations || 0}</span>
                                                                </td>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <td className="p-4">{Number(log.dive_count) || 0}</td>
                                                                <td className="p-4">{Number(log.dive_left_count) || 0}</td>
                                                                <td className="p-4">{Number(log.dive_right_count) || 0}</td>
                                                                <td className="p-4">{Number(log.dive_center_count) || 0}</td>
                                                                <td className="p-4">{Number(log.dive_load_left) || 0}</td>
                                                                <td className="p-4">{Number(log.dive_load_right) || 0}</td>
                                                                <td className="p-4">{Number(log.dive_load_center) || 0}</td>
                                                                <td className="p-4">{Number(log.impact_dive_load_left_high) || 0}</td>
                                                                <td className="p-4">{Number(log.impact_dive_load_right_high) || 0}</td>
                                                                <td className="p-4">{Number(log.total_jumps) || 0}</td>
                                                                <td className="p-4">{Number(log.ima_jump_count_high) || 0}</td>
                                                                <td className="p-4">{Number(log.accel_b1_avg_efforts) || 0}</td>
                                                                <td className="p-4">{Number(log.decel_b1_avg_efforts) || 0}</td>
                                                                <td className="p-4">{Number(log.accel_decel_efforts) || 0}</td>
                                                                <td className="p-4">{Number(log.dive_load_min) || 0}</td>
                                                                <td className="p-4">{Number(log.avg_time_to_feet) || 0}</td>
                                                            </>
                                                        )}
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
                    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {valdTests.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-3xl border border-dashed border-border text-muted-foreground shadow-sm">
                                <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                <p className="font-medium text-sm">{t('vald.no_data') || 'Sin datos de VALD disponibles'}</p>
                            </div>
                        ) : (
                            <div className="space-y-8">
                                {/* Parameter Selector */}
                                <div className="flex flex-wrap gap-2 p-1 bg-muted/50 rounded-2xl w-fit">
                                    {VALD_METRICS.map((m) => {
                                        // For the individual view, we try to use the first test found as a sample for the label
                                        const sampleTest = valdTests[0]
                                        const label = m.id === 'max' ? getMetricLabel(sampleTest) : m.label

                                        return (
                                            <button
                                                key={m.id}
                                                onClick={() => setSelectedMetric(m.id as any)}
                                                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${selectedMetric === m.id
                                                    ? 'bg-white text-indigo-600 shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-800'
                                                    }`}
                                            >
                                                {label}
                                            </button>
                                        )
                                    })}
                                </div>

                                {/* Summary Cards by Device */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    {['ForceFrame', 'ForceDecks', 'Dynamo'].map((device) => {
                                        const latest = valdTests.find((t: any) => t.device.toUpperCase() === device.toUpperCase())
                                        if (!latest) return null

                                        const lastTest = valdTests.find((t: any) => t.device.toUpperCase() === device.toUpperCase())
                                        if (!lastTest) return null

                                        const unit = getUnit(lastTest)
                                        const metricKeyL = VALD_METRICS.find(m => m.id === selectedMetric)?.key_l || 'left_value'
                                        const metricKeyR = VALD_METRICS.find(m => m.id === selectedMetric)?.key_r || 'right_value'

                                        // Determine card color based on device type
                                        let cardColorClass = '';
                                        const deviceUpper = (lastTest.device || '').toUpperCase();
                                        if (deviceUpper === 'FORCEFRAME') cardColorClass = 'bg-gradient-to-br from-blue-600 to-indigo-800 shadow-blue-500/20';
                                        else if (deviceUpper === 'FORCEDECKS') cardColorClass = 'bg-gradient-to-br from-orange-500 to-red-600 shadow-orange-500/20';
                                        else if (deviceUpper === 'DYNAMO') cardColorClass = 'bg-slate-50 border-2 border-slate-200 shadow-xl';

                                        const isDark = device.toUpperCase() !== 'DYNAMO';

                                        return (
                                            <div key={`summary-${device}`} className={`relative group overflow-hidden rounded-[32px] p-6 border shadow-sm hover:shadow-xl transition-all duration-300 ${cardColorClass} ${isDark ? 'border-transparent' : 'border-slate-200'}`}>
                                                <div className={`absolute top-0 right-0 p-8 transform translate-x-4 -translate-y-4 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity ${isDark ? 'text-white' : 'text-slate-400'}`}>
                                                    <Activity className="w-24 h-24 rotate-12" />
                                                </div>

                                                <div className="flex items-center gap-3 mb-6">
                                                    <div className={`p-2 rounded-xl ${device.toUpperCase() === 'DYNAMO' ? 'bg-indigo-50' : 'bg-white/10'}`}>
                                                        <Activity className={`w-4 h-4 ${device.toUpperCase() === 'DYNAMO' ? 'text-indigo-600' : 'text-white'}`} />
                                                    </div>
                                                    <span className={`text-[10px] font-black uppercase tracking-widest ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-400' : 'text-white/80'}`}>{device}</span>
                                                </div>

                                                <div className="space-y-1 mb-6">
                                                    <h4 className={`text-xs font-black uppercase line-clamp-1 ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-800' : 'text-white'}`}>
                                                        {latest.movement || latest.test_type}
                                                        <span className={`block text-[9px] mt-0.5 ${device.toUpperCase() === 'DYNAMO' ? 'text-indigo-500' : 'text-white/70'}`}>{getMetricLabel(latest)}</span>
                                                    </h4>
                                                    <p className={`text-[10px] font-bold uppercase ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-400' : 'text-white/60'}`}>{mounted ? new Date(latest.test_date).toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) : latest.test_date}</p>
                                                </div>

                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-1">
                                                        <span className={`text-[10px] font-black uppercase tracking-tighter ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-400' : 'text-white/50'}`}>Picos (L/R)</span>
                                                        <div className="flex items-center gap-2">
                                                            <span className={`text-lg font-black tracking-tighter ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-800' : 'text-white'}`}>{(latest.left_value || 0).toFixed(0)}</span>
                                                            <span className="text-slate-300">/</span>
                                                            <span className={`text-lg font-black tracking-tighter ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-800' : 'text-white'}`}>{(latest.right_value || 0).toFixed(0)}</span>
                                                            <span className={`text-[9px] font-bold uppercase ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-400' : 'text-white/60'}`}>{unit}</span>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-1">
                                                        <span className={`text-[10px] font-black uppercase tracking-tighter ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-400' : 'text-white/50'}`}>Medias (L/R)</span>
                                                        <div className="flex items-center gap-2">
                                                            <span className={`text-lg font-black tracking-tighter ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-500' : 'text-white/70'}`}>{(latest.left_avg || 0).toFixed(0)}</span>
                                                            <span className="text-slate-300">/</span>
                                                            <span className={`text-lg font-black tracking-tighter ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-500' : 'text-white/70'}`}>{(latest.right_avg || 0).toFixed(0)}</span>
                                                            <span className={`text-[9px] font-bold uppercase ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-400' : 'text-white/60'}`}>{unit}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {latest.imbalance_pct !== undefined && (
                                                    <div className={`mt-6 pt-6 border-t ${device.toUpperCase() === 'DYNAMO' ? 'border-border/50' : 'border-white/10'}`}>
                                                        <div className="flex items-center justify-between">
                                                            <span className={`text-[10px] font-black uppercase tracking-tighter ${device.toUpperCase() === 'DYNAMO' ? 'text-slate-400' : 'text-white/50'}`}>Asimetría</span>
                                                            <div className={`px-2 py-0.5 rounded-full text-[10px] font-black ${Math.abs(latest.imbalance_pct) > 15
                                                                ? (device.toUpperCase() === 'DYNAMO' ? 'bg-rose-50 text-rose-600' : 'bg-rose-200 text-rose-800')
                                                                : Math.abs(latest.imbalance_pct) > 10
                                                                    ? (device.toUpperCase() === 'DYNAMO' ? 'bg-amber-50 text-amber-600' : 'bg-amber-200 text-amber-800')
                                                                    : (device.toUpperCase() === 'DYNAMO' ? 'bg-emerald-50 text-emerald-600' : 'bg-white text-emerald-600')
                                                                }`}>
                                                                {Math.abs(latest.imbalance_pct).toFixed(2)}%
                                                            </div>
                                                        </div>
                                                        <div className={`mt-2 h-1 rounded-full overflow-hidden ${device.toUpperCase() === 'DYNAMO' ? 'bg-slate-100' : 'bg-white/20'}`}>
                                                            <div
                                                                className={`h-full rounded-full transition-all duration-1000 ${Math.abs(latest.imbalance_pct) > 15
                                                                    ? (device.toUpperCase() === 'DYNAMO' ? 'bg-rose-500' : 'bg-rose-200')
                                                                    : Math.abs(latest.imbalance_pct) > 10
                                                                        ? (device.toUpperCase() === 'DYNAMO' ? 'bg-amber-500' : 'bg-amber-200')
                                                                        : (device.toUpperCase() === 'DYNAMO' ? 'bg-emerald-500' : 'bg-white')
                                                                    }`}
                                                                style={{ width: `${Math.min(Math.abs(latest.imbalance_pct) * 2, 100)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>

                                {/* Evolution Charts */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {Array.from(new Set(valdTests.map((t: any) => `${t.device}-${t.movement || t.test_type}`)))
                                        .sort((a, b) => {
                                            const devA = a.split('-')[0].toUpperCase();
                                            const devB = b.split('-')[0].toUpperCase();
                                            const priority: Record<string, number> = { 'FORCEFRAME': 1, 'FORCEDECKS': 2, 'DYNAMO': 3 };
                                            return (priority[devA] || 99) - (priority[devB] || 99);
                                        })
                                        .slice(0, 4).map((testKey) => {
                                            const [device, ...moveParts] = testKey.split('-')
                                            const movement = moveParts.join('-')
                                            const history = valdTests.filter((t: any) => t.device === device && (t.movement || t.test_type) === movement).reverse()
                                            const unit = getUnit(history[0])
                                            const metricKeyL = VALD_METRICS.find(m => m.id === selectedMetric)?.key_l || 'left_value'
                                            const metricKeyR = VALD_METRICS.find(m => m.id === selectedMetric)?.key_r || 'right_value'

                                            return (
                                                <div key={`chart-${testKey}`} className="bg-card p-8 rounded-[32px] border border-border shadow-sm">
                                                    <div className="flex items-center justify-between mb-8">
                                                        <div className="space-y-1">
                                                            <h4 className="text-sm font-black text-slate-800 uppercase tracking-tight">{movement}</h4>
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{device}</p>
                                                        </div>
                                                        <div className="flex gap-4">
                                                            <div className="flex items-center gap-1.5">
                                                                <div className="w-2 h-2 rounded-full bg-blue-500" />
                                                                <span className="text-[9px] font-black text-slate-400 uppercase">L</span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5">
                                                                <div className="w-2 h-2 rounded-full bg-orange-500" />
                                                                <span className="text-[9px] font-black text-slate-400 uppercase">R</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="h-56">
                                                        {history.length >= 2 ? (
                                                            <ResponsiveContainer width="100%" height="100%">
                                                                <LineChart data={history} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                                                                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
                                                                    <XAxis
                                                                        dataKey="test_date"
                                                                        tickFormatter={(val) => mounted ? new Date(val).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' }) : val}
                                                                        tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))', fontWeight: 700 }}
                                                                        axisLine={false}
                                                                        tickLine={false}
                                                                    />
                                                                    <YAxis
                                                                        tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))', fontWeight: 700 }}
                                                                        axisLine={false}
                                                                        tickLine={false}
                                                                        tickFormatter={(val) => `${val}${unit}`}
                                                                    />
                                                                    <RechartsTooltip
                                                                        content={({ active, payload, label }) => {
                                                                            if (active && payload && payload.length) {
                                                                                return (
                                                                                    <div className="bg-white/95 backdrop-blur-md p-3 border border-border shadow-2xl rounded-2xl">
                                                                                        <p className="text-[10px] font-black text-slate-800 uppercase mb-2 border-b border-slate-100 pb-2">{mounted ? new Date(label).toLocaleDateString() : label}</p>
                                                                                        <div className="space-y-1.5">
                                                                                            {payload.map((entry: any) => (
                                                                                                <div key={entry.name} className="flex items-center justify-between gap-4">
                                                                                                    <div className="flex items-center gap-2">
                                                                                                        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: entry.color }} />
                                                                                                        <span className="text-[10px] font-bold text-slate-500 uppercase">{entry.name}</span>
                                                                                                    </div>
                                                                                                    <span className="text-[10px] font-black text-slate-800">{entry.value.toFixed(1)} {unit}</span>
                                                                                                </div>
                                                                                            ))}
                                                                                        </div>
                                                                                    </div>
                                                                                )
                                                                            }
                                                                            return null
                                                                        }}
                                                                    />
                                                                    <Line
                                                                        type="monotone"
                                                                        dataKey={metricKeyL}
                                                                        name="Izquierda"
                                                                        stroke="#3b82f6"
                                                                        strokeWidth={4}
                                                                        dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }}
                                                                        activeDot={{ r: 6, strokeWidth: 0 }}
                                                                    />
                                                                    <Line
                                                                        type="monotone"
                                                                        dataKey={metricKeyR}
                                                                        name="Derecha"
                                                                        stroke="#f97316"
                                                                        strokeWidth={4}
                                                                        dot={{ r: 4, fill: '#f97316', strokeWidth: 2, stroke: '#fff' }}
                                                                        activeDot={{ r: 6, strokeWidth: 0 }}
                                                                    />
                                                                </LineChart>
                                                            </ResponsiveContainer>
                                                        ) : (
                                                            <div className="h-full flex flex-col items-center justify-center bg-muted/20 rounded-2xl border-2 border-dashed border-border gap-2">
                                                                <p className="text-[10px] font-black text-muted-foreground uppercase">Datos insuficientes para gráfica</p>
                                                                <p className="text-[12px] font-bold text-foreground">{(history[0]?.[metricKeyL] || 0).toFixed(1)} {unit} (L) / {(history[0]?.[metricKeyR] || 0).toFixed(1)} {unit} (R)</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                </div>

                                {/* Detailed Tests Table */}
                                <div className="bg-card rounded-[32px] border border-border shadow-sm overflow-hidden">
                                    <div className="p-6 border-b border-border bg-muted/20 flex justify-between items-center">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-slate-100 rounded-xl">
                                                <Activity className="w-4 h-4 text-slate-600" />
                                            </div>
                                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Historial Detallado - VALD</h3>
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-[11px]">
                                            <thead>
                                                <tr className="bg-muted/10 text-muted-foreground uppercase font-black border-b border-border">
                                                    <th className="p-5 font-black tracking-widest">{t('common.date')}</th>
                                                    <th className="p-5 font-black tracking-widest">{t('vald.test_type')}</th>
                                                    <th className="p-5 font-black tracking-widest">{t('vald.device')}</th>
                                                    <th className="p-5 font-black tracking-widest">L</th>
                                                    <th className="p-5 font-black tracking-widest">R</th>
                                                    <th className="p-5 font-black tracking-widest text-center">{t('vald.asymmetry')}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {valdTests.map((test: any) => {
                                                    const unit = getUnit(test)
                                                    const metricKeyL = VALD_METRICS.find(m => m.id === selectedMetric)?.key_l || 'left_value'
                                                    const metricKeyR = VALD_METRICS.find(m => m.id === selectedMetric)?.key_r || 'right_value'

                                                    return (
                                                        <tr key={test.id} className="hover:bg-muted/30 transition-all group border-transparent">
                                                            <td className="p-5">
                                                                <div className="flex flex-col">
                                                                    <span className="font-black text-slate-800 uppercase text-[12px]">{mounted ? new Date(test.test_date).toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) : test.test_date}</span>
                                                                    <span className="text-[9px] text-slate-400 font-black uppercase tracking-tighter">{test.test_time?.substring(0, 5)}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-5">
                                                                <div className="flex flex-col">
                                                                    <span className="font-black text-slate-800 uppercase tracking-tight">{test.movement || test.test_type}</span>
                                                                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{test.position || ''}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-5">
                                                                <span className="px-3 py-1 bg-slate-50 text-slate-500 rounded-full font-black uppercase tracking-widest text-[9px] border border-slate-100">
                                                                    {test.device}
                                                                </span>
                                                            </td>
                                                            <td className="p-5">
                                                                <div className="flex items-baseline gap-1">
                                                                    <span className="font-black text-blue-600 text-sm">{(Number(test[metricKeyL]) || 0).toFixed(selectedMetric === 'max' ? 0 : 1)}</span>
                                                                    <span className="text-[9px] font-bold text-slate-400 uppercase">{unit}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-5">
                                                                <div className="flex items-baseline gap-1">
                                                                    <span className="font-black text-orange-600 text-sm">{(Number(test[metricKeyR]) || 0).toFixed(selectedMetric === 'max' ? 0 : 1)}</span>
                                                                    <span className="text-[9px] font-bold text-slate-400 uppercase">{unit}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-5 text-center">
                                                                <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl font-black text-[10px] shadow-sm ${Math.abs(Number(test.imbalance_pct) || 0) > 15 ? 'bg-rose-50 text-rose-700 border border-rose-100' :
                                                                    Math.abs(Number(test.imbalance_pct) || 0) > 10 ? 'bg-amber-50 text-amber-700 border border-amber-100' :
                                                                        'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                                                    }`}>
                                                                    {(Number(test.imbalance_pct) || 0).toFixed(1)}%
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}


                {activeTab === 'analytics' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {analytics.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-3xl border border-dashed border-border text-muted-foreground">
                                <FlaskConical className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                <p className="font-medium text-sm">Sin analíticas registradas.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-4">
                                {analytics.map((item) => (
                                    <div key={item.id} className="bg-card p-6 rounded-3xl border border-border shadow-sm hover:shadow-md transition-all">
                                        <div className="flex justify-between items-center mb-6">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 bg-purple-100 rounded-xl">
                                                    <FlaskConical className="w-5 h-5 text-purple-600" />
                                                </div>
                                                <div>
                                                    <h4 className="font-black text-slate-800 uppercase tracking-tight">Analítica Completa</h4>
                                                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">{mounted ? new Date(item.test_date).toLocaleDateString() : ''}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                                            {[
                                                { label: 'Hemoglobina', value: item.hemoglobin, unit: 'g/dL' },
                                                { label: 'Hematocrito', value: item.hematocrit, unit: '%' },
                                                { label: 'Glucosa', value: item.glucose, unit: 'mg/dL' },
                                                { label: 'Creatinina', value: item.creatinine, unit: 'mg/dL' },
                                                { label: 'Sodio', value: item.sodium, unit: 'mEq/L' },
                                                { label: 'Potasio', value: item.potassium, unit: 'mEq/L' },
                                                { label: 'Hierro', value: item.iron, unit: 'μg/dL' },
                                                { label: 'Ferritina', value: item.ferritin, unit: 'ng/mL' },
                                                { label: 'Vitamina D', value: item.vitamin_d, unit: 'ng/mL' },
                                                { label: 'CPK', value: item.cpk, unit: 'U/L' },
                                            ].map(metric => metric.value && (
                                                <div key={metric.label} className="p-3 bg-muted/20 border border-border rounded-2xl flex flex-col items-center gap-1">
                                                    <p className="text-[8px] font-black text-muted-foreground uppercase tracking-tighter text-center">{metric.label}</p>
                                                    <p className="text-xs font-black text-primary">
                                                        {metric.value} <span className="text-[8px] opacity-40">{metric.unit}</span>
                                                    </p>
                                                </div>
                                            ))}
                                        </div>

                                        {item.notes && (
                                            <div className="mt-6 p-4 bg-slate-50 border border-slate-100 rounded-2xl">
                                                <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mb-1">Observaciones</p>
                                                <p className="text-xs text-slate-600 italic">"{item.notes}"</p>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'cpk' && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {cpkData.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-3xl border border-dashed border-border text-muted-foreground">
                                <TrendingUp className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                <p className="font-medium text-sm">Sin registros de CPK.</p>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {/* CPK Chart */}
                                <div className="bg-card p-6 rounded-3xl border border-border shadow-sm h-64">
                                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight mb-4">Evolución de Carga Muscular (CPK)</h3>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={[...cpkData].reverse()}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                            <XAxis
                                                dataKey="test_date"
                                                tickFormatter={(val) => mounted ? new Date(val).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' }) : val}
                                                tick={{ fontSize: 10, fontWeight: 700 }}
                                            />
                                            <YAxis tick={{ fontSize: 10, fontWeight: 700 }} />
                                            <RechartsTooltip
                                                contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                                labelFormatter={(val) => mounted ? new Date(val).toLocaleDateString() : val}
                                            />
                                            <Line type="monotone" dataKey="cpk_value" name="CPK (U/L)" stroke="#f97316" strokeWidth={4} dot={{ r: 6, fill: '#f97316', strokeWidth: 2, stroke: '#fff' }} />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* CPK List */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {cpkData.map((item) => (
                                        <div key={item.id} className="bg-card p-5 rounded-3xl border border-border shadow-sm flex items-center justify-between group hover:border-orange-200 transition-all">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 rounded-2xl bg-orange-50 flex flex-col items-center justify-center border border-orange-100 group-hover:bg-orange-500 group-hover:text-white transition-all">
                                                    <span className="text-[9px] font-black uppercase leading-none">{mounted ? new Date(item.test_date).toLocaleDateString('es-ES', { month: 'short' }) : ''}</span>
                                                    <span className="text-lg font-black leading-none">{mounted ? new Date(item.test_date).getDate() : ''}</span>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">{mounted ? new Date(item.test_date).getFullYear() : ''}</p>
                                                    <h4 className="font-black text-lg text-slate-800">{item.cpk_value} <span className="text-[10px] text-slate-400">U/L</span></h4>
                                                </div>
                                            </div>
                                            {item.notes && (
                                                <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-orange-500 transition-all" title={item.notes}>
                                                    <FileText className="w-4 h-4" />
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}
