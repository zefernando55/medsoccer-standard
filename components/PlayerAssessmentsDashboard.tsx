'use client'

import { useState, useEffect } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePermissions } from '@/hooks/usePermissions'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, Plus, Activity, Target, Zap, TrendingUp, Heart, Scale, Gauge, Trash2, Edit2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
    AreaChart, Area
} from 'recharts'

interface PlayerAssessmentsDashboardProps {
    player: any
    fieldTests: any[]
    strengthTests: any[]
    sprintKinematics: any[]
    jumpTests: any[]
    mobilityTests: any[]
    bodyComposition: any[]
    valdTests: any[]
    performanceResults: any[]
    genericAssessments?: any[]
}

export default function PlayerAssessmentsDashboard({
    player,
    fieldTests,
    strengthTests,
    sprintKinematics,
    jumpTests,
    mobilityTests,
    bodyComposition,
    valdTests,
    performanceResults,
    genericAssessments = []
}: PlayerAssessmentsDashboardProps) {
    const { t } = useI18n()
    const { can } = usePermissions()
    const router = useRouter()
    const supabase = createClient()
    const [selectedHistory, setSelectedHistory] = useState<{ type: string, data: any[] } | null>(null)
    const [selectedAssessment, setSelectedAssessment] = useState<{ type: string, data: any } | null>(null)
    const [mounted, setMounted] = useState(false)

    const handleDelete = async (id: string, type: string) => {
        if (!confirm(t('common.confirm_delete'))) return

        try {
            // Map type to table name
            let tableName = ''
            if (type === 'field') tableName = 'field_tests'
            if (type === 'strength') tableName = 'performance_test_results' // simplified for now as per main dashboard
            if (type === 'jump') tableName = 'jump_tests'
            if (type === 'body') tableName = 'body_composition'
            if (type === 'mobility') tableName = 'mobility_assessments'

            if (!tableName) return

            const { error } = await supabase.from(tableName).delete().eq('id', id)
            if (error) throw error

            router.refresh()
            setSelectedAssessment(null)
            setSelectedHistory(null)
        } catch (err) {
            console.error(err)
            alert('Error al eliminar')
        }
    }

    useEffect(() => {
        setMounted(true)
    }, [])

    // --- LÓGICA DE MÉTRICAS Y MEJORA ---
    // Filtrar tests con valores 0 para evitar registros fantasma en todo el dashboard
    const cleanValdTests = valdTests.filter(t =>
        (Number(t.left_value) || 0) > 0 ||
        (Number(t.right_value) || 0) > 0 ||
        (Number(t.max_value) || 0) > 0
    )

    const MetricImprovementCard = ({ label, current, previous, unit, history, color = 'blue', isUnilateral = false }: any) => {
        // Calcular mejora para el valor principal (o izquierdo si es unilateral)
        const calculateDiff = (curr: number, prev: number | undefined) => {
            if (prev === undefined) return { diff: 0, pct: 0 }
            const diff = curr - prev
            const pct = (diff / prev) * 100
            return { diff, pct }
        }

        const stats = isUnilateral
            ? {
                L: calculateDiff(current.L, previous?.L),
                R: calculateDiff(current.R, previous?.R),
                asim: (current.L && current.R) ? Math.abs(((current.L - current.R) / Math.max(current.L, current.R)) * 100) : 0
            }
            : calculateDiff(current, previous)

        const isImprovement = (val: number) => unit === 's' ? val < 0 : val > 0
        const getTrendColor = (val: number) => val === 0 ? 'text-slate-400' : isImprovement(val) ? 'text-green-500' : 'text-red-500'

        const chartColor = color === 'blue' ? '#3b82f6' : color === 'purple' ? '#a855f7' : color === 'emerald' ? '#10b981' : color === 'orange' ? '#f97316' : color === 'cyan' ? '#06b6d4' : color === 'slate' ? '#64748b' : '#6366f1'

        // Determine background styles based on color
        const cardBgClass = {
            blue: 'bg-gradient-to-br from-blue-600 to-indigo-800 text-white shadow-blue-500/10 border-transparent',
            orange: 'bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-orange-500/10 border-transparent',
            slate: 'bg-slate-50 text-slate-900 border-slate-200 shadow-sm',
            indigo: 'bg-indigo-50 text-indigo-900 border-indigo-100 shadow-sm',
            emerald: 'bg-card text-foreground border-border shadow-sm',
            cyan: 'bg-card text-foreground border-border shadow-sm',
            purple: 'bg-card text-foreground border-border shadow-sm',
            pink: 'bg-card text-foreground border-border shadow-sm',
            green: 'bg-card text-foreground border-border shadow-sm'
        }[color as string] || 'bg-card text-foreground border-border shadow-sm'

        const isDark = ['blue', 'orange'].includes(color);

        return (
            <div className={`p-4 rounded-3xl border shadow-sm flex flex-col justify-between hover:shadow-md transition-all group ${cardBgClass}`}>
                <div className="flex justify-between items-start mb-2">
                    <div className="flex-1 overflow-hidden">
                        <p className={`text-[10px] font-black uppercase tracking-widest truncate ${isDark ? 'text-white/70' : 'text-muted-foreground'}`}>{label}</p>

                        {isUnilateral ? (
                            <div className="space-y-1 mt-1">
                                <div className={`flex justify-between items-center ${isDark ? 'bg-white/10' : 'bg-slate-100 dark:bg-slate-800/50'} p-1.5 rounded-lg px-2`}>
                                    <span className={`text-[9px] font-bold ${isDark ? 'text-white/60' : 'text-slate-400'}`}>L</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-black">{current.L.toFixed(2)}<span className="text-[8px] ml-0.5">{unit}</span></span>
                                        {previous?.L !== undefined && (
                                            <span className={`text-[8px] font-bold ${isDark ? (isImprovement((stats as any).L.diff) ? 'text-emerald-300' : 'text-rose-200') : getTrendColor((stats as any).L.diff)}`}>
                                                ({(stats as any).L.pct > 0 ? '+' : ''}{(stats as any).L.pct.toFixed(2)}%)
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className={`flex justify-between items-center ${isDark ? 'bg-white/10' : 'bg-slate-100 dark:bg-slate-800/50'} p-1.5 rounded-lg px-2`}>
                                    <span className={`text-[9px] font-bold ${isDark ? 'text-white/60' : 'text-slate-400'}`}>R</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-black">{Number(current.R || 0).toFixed(2)}<span className="text-[8px] ml-0.5">{unit}</span></span>
                                        {previous?.R !== undefined && (
                                            <span className={`text-[8px] font-bold ${isDark ? (isImprovement((stats as any).R.diff) ? 'text-emerald-300' : 'text-rose-200') : getTrendColor((stats as any).R.diff)}`}>
                                                ({(stats as any).R.pct > 0 ? '+' : ''}{(stats as any).R.pct.toFixed(2)}%)
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex justify-between items-center pt-1 px-1">
                                    <span className={`text-[9px] font-bold uppercase ${isDark ? 'text-white/50' : 'text-slate-400'}`}>{t('assessments.charts.asymmetry')}</span>
                                    <span className={`text-[10px] font-black ${isDark ? ((stats as any).asim > 15 ? 'text-rose-200' : 'text-white') : ((stats as any).asim > 15 ? 'text-red-500' : 'text-primary')}`}>
                                        {Number((stats as any).asim || 0).toFixed(2)}%
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <>
                                <h4 className="text-xl font-black flex items-baseline gap-1">
                                    {Number(current || 0).toFixed(2)}
                                    <span className="text-[10px] text-slate-400 font-bold uppercase">{unit}</span>
                                </h4>
                                {previous !== undefined && (
                                    <div className={`flex items-center gap-0.5 font-black text-[10px] ${getTrendColor((stats as any).diff)}`}>
                                        {(stats as any).diff > 0 ? '+' : ''}{Number((stats as any).diff || 0).toFixed(2)}
                                        <span>({(stats as any).pct > 0 ? '+' : ''}{Number((stats as any).pct || 0).toFixed(2)}%)</span>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>

                <div className="h-12 w-full opacity-60 group-hover:opacity-100 transition-opacity mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={history}>
                            <defs>
                                <linearGradient id={`grad-${label.replace(/[^a-zA-Z0-9]/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={chartColor} stopOpacity={0.3} />
                                    <stop offset="95%" stopColor={chartColor} stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <Tooltip
                                labelFormatter={(val) => new Date(val).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}
                                contentStyle={{ borderRadius: '8px', border: 'none', backgroundColor: 'rgba(255, 255, 255, 0.9)', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                itemStyle={{ fontSize: '10px', fontWeight: 'bold' }}
                                formatter={(val: any) => [Number(val).toFixed(2), '']}
                            />
                            {isUnilateral ? (
                                <>
                                    <Area type="monotone" dataKey="L" stroke={chartColor} strokeWidth={2} fillOpacity={0.1} fill={chartColor} isAnimationActive={false} />
                                    <Area type="monotone" dataKey="R" stroke="#94a3b8" strokeWidth={2} strokeDasharray="4 4" fill="transparent" isAnimationActive={false} />
                                </>
                            ) : (
                                <Area type="monotone" dataKey="val" stroke={chartColor} strokeWidth={2} fillOpacity={1} fill={`url(#grad-${label.replace(/[^a-zA-Z0-9]/g, '')})`} isAnimationActive={false} />
                            )}
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>
        )
    }



    const SpeedProfileCard = ({ metrics }: { metrics: any[] }) => {
        if (!metrics || metrics.length === 0) return null

        // Find 10m, 20m, 30m metrics
        const m10 = metrics.find(m => m.label.includes('10m'))
        const m20 = metrics.find(m => m.label.includes('20m'))
        const m30 = metrics.find(m => m.label.includes('30m'))

        if (!m10 && !m20 && !m30) return null

        return (
            <div className="bg-card p-4 rounded-3xl border border-border shadow-sm flex flex-col justify-between hover:shadow-md transition-all group col-span-1 md:col-span-2">
                <div className="flex items-center gap-2 mb-4">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-xl text-blue-600">
                        <Activity size={18} />
                    </div>
                    <span className="text-sm font-black uppercase text-foreground tracking-widest">{t('assessments.chart_speed')}</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    {[m10, m20, m30].map((m, idx) => (
                        <div key={idx} className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl">
                            <p className="text-[10px] font-black uppercase text-slate-400 mb-1">{(idx + 1) * 10}m</p>
                            {m ? (
                                <div>
                                    <span className="text-xl font-black text-foreground">{Number(m.current).toFixed(2)}<span className="text-[10px] ml-0.5 text-slate-400">s</span></span>
                                    {m.previous !== undefined && (
                                        <div className={`text-[10px] font-bold ${(m.unit === 's' ? m.current < m.previous : m.current > m.previous) ? 'text-green-500' : 'text-red-500'}`}>
                                            {m.current < m.previous ? '' : '+'}{(m.current - m.previous).toFixed(2)}
                                        </div>
                                    )}
                                </div>
                            ) : <span className="text-xs text-slate-300">-</span>}
                        </div>
                    ))}
                </div>

                {/* Simplified History - Show fastest (usually 10m scaled or average?? No just show 30m trend if available or 10m) */}
                <div className="h-16 w-full opacity-60 group-hover:opacity-100 transition-opacity mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={m30?.history || m10?.history}>
                            <Line type="monotone" dataKey="val" stroke="#3b82f6" strokeWidth={3} dot={{ r: 2 }} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
        )
    }

    const getAllMetrics = () => {
        const metrics: any[] = []

        const addMetric = (label: string, data: any[], key: string | { L: string, R: string }, unit: string, color: string) => {
            if (typeof key === 'string') {
                const history = data
                    .filter(d => d[key] !== null && d[key] !== undefined)
                    .map(d => ({ date: d.assessment_date || d.test_date, val: Number(d[key]) }))
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

                if (history.length > 0) {
                    metrics.push({
                        label,
                        current: history[history.length - 1].val,
                        previous: history.length > 1 ? history[history.length - 2].val : undefined,
                        unit,
                        history,
                        color,
                        isUnilateral: false
                    })
                }
            } else {
                const history = data
                    .filter(d => (d[key.L] !== null && d[key.L] !== undefined) || (d[key.R] !== null && d[key.R] !== undefined))
                    .map(d => ({
                        date: d.assessment_date || d.test_date,
                        L: Number(d[key.L] || 0),
                        R: Number(d[key.R] || 0)
                    }))
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

                if (history.length > 0) {
                    metrics.push({
                        label,
                        current: history[history.length - 1],
                        previous: history.length > 1 ? history[history.length - 2] : undefined,
                        unit,
                        history,
                        color,
                        isUnilateral: true
                    })
                }
            }
        }

        // Helper to combine datasets
        const combineData = (primary: any[], secondary: any[], primaryKey: string | { L: string, R: string }, secondaryKey: string | { L: string, R: string }) => {
            const combined: any[] = []

            primary.forEach(d => {
                if (typeof primaryKey === 'string') {
                    if (d[primaryKey] !== null) combined.push({ assessment_date: d.assessment_date || d.test_date, val: d[primaryKey] })
                } else {
                    if (d[primaryKey.L] !== null || d[primaryKey.R] !== null) {
                        combined.push({ assessment_date: d.assessment_date || d.test_date, L: d[primaryKey.L], R: d[primaryKey.R] })
                    }
                }
            })

            secondary.forEach(d => {
                if (typeof secondaryKey === 'string') {
                    if (d[secondaryKey] !== null) combined.push({ assessment_date: d.assessment_date || d.test_date, val: d[secondaryKey] })
                } else {
                    if (d[secondaryKey.L] !== null || d[secondaryKey.R] !== null) {
                        combined.push({ assessment_date: d.assessment_date || d.test_date, L: d[secondaryKey.L], R: d[secondaryKey.R] })
                    }
                }
            })

            // Sort by date unique
            return combined.sort((a, b) => new Date(a.assessment_date).getTime() - new Date(b.assessment_date).getTime())
        }

        // 1. Field Tests (Merged)
        addMetric('Sprint 10m', combineData(fieldTests, genericAssessments, 'sprint_10m', 'field_10m'), 'val', 's', 'blue')
        addMetric('Sprint 20m', fieldTests, 'sprint_20m', 's', 'blue')
        addMetric('Sprint 30m', combineData(fieldTests, genericAssessments, 'sprint_30m', 'field_30m'), 'val', 's', 'blue')
        addMetric('Yo-Yo IR1', fieldTests, 'yo_yo_ir1_distance', 'm', 'blue')
        addMetric('30-15 IFT', combineData(fieldTests, genericAssessments, 'ift_30_15_speed', 'field_30_15_ift_speed'), 'val', 'km/h', 'blue')

        // 2. Jump Tests (Merged)
        addMetric(`${t('assessments.charts.jump')} CMJ`, combineData(jumpTests, genericAssessments, 'cmj_height', 'cmj_height'), 'val', 'cm', 'emerald')
        addMetric(`${t('assessments.charts.jump')} SJ`, jumpTests, 'sj_height', 'cm', 'emerald')
        addMetric(`${t('assessments.charts.jump')} DJ`, jumpTests, 'dj_height', 'cm', 'emerald')

        // 3. Dynamic Performance Results
        const perfTypes = Array.from(new Set(performanceResults.map(p => p.test_type_name)))
        perfTypes.forEach(name => {
            const subset = performanceResults.filter(p => p.test_type_name === name)
            // Check if ANY record has L/R values > 0, override is_unilateral flag if so
            const hasLR = subset.some(p => (Number(p.value_left) || 0) > 0 || (Number(p.value_right) || 0) > 0)
            const isUnilateral = subset[0].is_unilateral || hasLR

            const category = subset[0].category
            const unit = category === 'max_strength' ? 'kg' : 'N'
            const color = category === 'max_strength' ? 'purple' : 'indigo'
            const cleanName = name.replace(/\(.*\)/g, '').trim()
            const label = `${cleanName} (${unit})`

            if (isUnilateral) {
                addMetric(label, subset, { L: 'value_left', R: 'value_right' }, unit, color)
            } else {
                addMetric(label, subset, 'value_bilateral', unit, color)
            }
        })

        // 4. Body Composition (Manual assessments often have these too)
        addMetric(t('assessments.weight'), bodyComposition, 'weight', 'kg', 'cyan')
        addMetric(t('assessments.charts.fat_carter'), bodyComposition, 'carter_fat_percent', '%', 'cyan')
        addMetric(t('assessments.charts.fat_faulkner'), bodyComposition, 'faulkner_fat_percent', '%', 'emerald')
        addMetric(t('assessments.charts.sum_6'), combineData(bodyComposition, genericAssessments, 'skinfold_sum', 'skinfold_sum'), 'val', 'mm', 'blue')

        // 5. Mobility (Merged)
        addMetric(t('assessments.hip_flexion'), combineData(mobilityTests, genericAssessments, { L: 'hip_flexion_left', R: 'hip_flexion_right' }, { L: 'hip_flexion_l', R: 'hip_flexion_r' }), { L: 'L', R: 'R' }, '°', 'pink')
        addMetric(t('assessments.dorsiflexion'), combineData(mobilityTests, genericAssessments, { L: 'lunge_test_left', R: 'lunge_test_right' }, { L: 'mov_lunge_test_l', R: 'mov_lunge_test_r' }), { L: 'L', R: 'R' }, '°', 'pink')
        addMetric('Ankle SDT', mobilityTests, { L: 'ankle_sdt_left', R: 'ankle_sdt_right' }, '°', 'pink')

        // 6. VALD
        const getValdUnit = (move: string, type: string) => {
            const m = (move || '').toUpperCase()
            const t = (type || '').toUpperCase()
            const isForceMove = m.includes('FLEXI') || m.includes('EXTEN') || m.includes('FORCE') || m.includes('STRENGTH') ||
                m.includes('PLANTAR') || m.includes('ADDUCT') || m.includes('ABDUCT') || m.includes('ROTAT') || m.includes('SQUEEZE');

            if (t === 'JUMP' || ['CMJ', 'SJ', 'DJ', 'JUMP', 'DROP'].some(x => m.includes(x))) return 'cm'
            if (t === 'ROM' || (!isForceMove && (m.includes('ROM') || t.includes('MOBILITY')))) return '°'
            return 'N'
        }

        const valdTypes = Array.from(new Set(cleanValdTests.map((t: any) => `${t.device}|${t.movement || t.test_type}`)))
        valdTypes.forEach(typeKey => {
            const [device, name] = typeKey.split('|')
            const subset = cleanValdTests.filter((t: any) => t.device === device && (t.movement || t.test_type) === name)

            // Filter out 0 values
            const cleanSubset = subset.filter(t =>
                (Number(t.left_value) || 0) > 0 ||
                (Number(t.right_value) || 0) > 0
            )

            if (cleanSubset.length > 0) {
                const unit = getValdUnit(name, cleanSubset[0].test_type)

                // Color based on device
                let color = 'indigo'
                const devUpper = (device || '').toUpperCase()
                if (devUpper.includes('FORCEDECKS')) color = 'orange'
                else if (devUpper.includes('FORCEFRAME')) color = 'blue'
                else if (devUpper.includes('DYNAMO')) color = 'slate'

                addMetric(name, cleanSubset, { L: 'left_value', R: 'right_value' }, unit, color)
            }
        })

        // 7. Manual Strength from Assessments table
        addMetric('RM Squat', genericAssessments, 'fgen_rm_sq', 'kg/kg', 'green')
        addMetric('RM Bench Press', genericAssessments, 'fgen_rm_bp', 'kg/kg', 'green')
        addMetric('RM Peso Muerto', genericAssessments, 'fgen_rm_pd', 'kg/kg', 'green')

        return metrics
    }

    const allMetrics = mounted ? getAllMetrics() : []

    // Obtener la valoración más reciente de cada tipo (legacy logic)
    const latestField = fieldTests[0]
    const latestStrength = strengthTests[0]
    const latestSprint = sprintKinematics[0]
    const latestJump = jumpTests[0]
    const latestMobility = mobilityTests[0]
    const latestBody = bodyComposition[0]
    const latestVald = cleanValdTests[0]

    return (
        <div className="space-y-6 pb-12 animate-fade-in">
            {/* Header */}
            <div className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground p-6 rounded-[2rem] shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-32 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16"></div>

                <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link
                            href="/assessments/vald"
                            className="w-12 h-12 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-2xl transition-all"
                        >
                            <ArrowLeft className="w-6 h-6" />
                        </Link>

                        <div className="w-16 h-16 rounded-full bg-white/10 overflow-hidden relative shadow-lg">
                            {player.photo_url ? (
                                <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                            ) : (
                                <div className="flex items-center justify-center h-full text-2xl font-bold">
                                    {player.name.charAt(0)}
                                </div>
                            )}
                        </div>

                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-foreground/60 mb-1">
                                {t('assessments.physical_assessments')}
                            </p>
                            <h1 className="text-2xl font-black tracking-tight">
                                {player.number && `#${player.number} - `}{player.name}
                            </h1>
                            <p className="text-sm text-primary-foreground/80 font-medium">{player.position}</p>
                        </div>
                    </div>

                    {can('assessments', 'create') && (
                        <Link
                            href="/assessments/new"
                            className="flex items-center gap-2 bg-primary hover:bg-primary text-white px-6 py-3 rounded-xl transition-all shadow-lg hover:shadow-xl font-semibold border border-primary/50/30"
                        >
                            <Plus className="w-5 h-5" />
                            {t('assessments.new_btn')}
                        </Link>
                    )}
                </div>
            </div>

            {/* Dashboard de Mejora y Tendencias */}
            {allMetrics.length > 0 && (
                <div className="space-y-4">
                    <h2 className="text-sm font-black uppercase text-muted-foreground tracking-widest px-2 flex items-center gap-2">
                        <TrendingUp size={16} /> Últimas Tendencias y Mejora
                    </h2>
                    <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                        {/* Speed Profile Card (Replaces individual 10m, 20m, 30m) */}
                        <SpeedProfileCard metrics={allMetrics} />

                        {allMetrics
                            .filter(m => !m.label.includes('Sprint 10m') && !m.label.includes('Sprint 20m') && !m.label.includes('Sprint 30m'))
                            .map((m, i) => (
                                <MetricImprovementCard key={i} {...m} />
                            ))}
                    </div>
                </div>
            )}

            {/* Grid de Tarjetas de Valoraciones */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Tarjeta: Pruebas de Campo */}
                {latestField && (
                    <div
                        onClick={() => setSelectedAssessment({ type: 'field', data: latestField })}
                        className="card bg-gradient-to-br from-primary/5 to-blue-100 dark:from-blue-950 dark:to-blue-900 p-6 rounded-2xl shadow-lg border-2 border-blue-200 dark:border-blue-800 cursor-pointer hover:scale-[1.02] transition-all"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Activity className="w-6 h-6 text-primary dark:text-blue-400" />
                                <h3 className="text-lg font-black text-blue-900 dark:text-blue-100">{t('assessments.field_tests')}</h3>
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedHistory({ type: 'field', data: fieldTests });
                                }}
                                className="px-3 py-1 bg-primary text-white rounded-lg text-[10px] font-black hover:bg-primary transition-colors uppercase"
                            >
                                {t('assessments.view_history')}
                            </button>
                        </div>
                        <p className="text-xs text-primary dark:text-blue-300 mb-4">
                            {new Date(latestField.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            {latestField.sprint_10m && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-primary dark:text-blue-300">10m</span>
                                    <span className="text-lg font-black text-blue-900 dark:text-blue-100">{Number(latestField.sprint_10m).toFixed(2)}s</span>
                                </div>
                            )}
                            {latestField.sprint_20m && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-primary dark:text-blue-300">20m</span>
                                    <span className="text-lg font-black text-blue-900 dark:text-blue-100">{Number(latestField.sprint_20m).toFixed(2)}s</span>
                                </div>
                            )}
                            {latestField.sprint_30m && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-primary dark:text-blue-300">30m</span>
                                    <span className="text-lg font-black text-blue-900 dark:text-blue-100">{Number(latestField.sprint_30m).toFixed(2)}s</span>
                                </div>
                            )}
                            {latestField.yo_yo_ir1_distance && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-primary dark:text-blue-300">Yo-Yo IR1</span>
                                    <span className="text-lg font-black text-blue-900 dark:text-blue-100">{Number(latestField.yo_yo_ir1_distance).toFixed(2)}m</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Tarjeta: Fuerza General */}
                {latestStrength && (
                    <div
                        onClick={() => setSelectedAssessment({ type: 'strength', data: latestStrength })}
                        className="card bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950 dark:to-purple-900 p-6 rounded-2xl shadow-lg border-2 border-purple-200 dark:border-purple-800 cursor-pointer hover:scale-[1.02] transition-all"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Target className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                                <h3 className="text-lg font-black text-purple-900 dark:text-purple-100">{t('assessments.strength_tests')}</h3>
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedHistory({ type: 'strength', data: strengthTests });
                                }}
                                className="px-3 py-1 bg-primary text-white rounded-lg text-[10px] font-black hover:bg-primary transition-colors uppercase"
                            >
                                {t('assessments.view_history')}
                            </button>
                        </div>
                        <p className="text-xs text-purple-700 dark:text-purple-300 mb-4">
                            {new Date(latestStrength.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            {latestStrength.squat_1rm && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-purple-700 dark:text-purple-300">Squat 1RM</span>
                                    <span className="text-lg font-black text-purple-900 dark:text-purple-100">{Number(latestStrength.squat_1rm).toFixed(2)}kg</span>
                                </div>
                            )}
                            {latestStrength.bench_press_1rm && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-purple-700 dark:text-purple-300">Bench Press 1RM</span>
                                    <span className="text-lg font-black text-purple-900 dark:text-purple-100">{Number(latestStrength.bench_press_1rm).toFixed(2)}kg</span>
                                </div>
                            )}
                            {latestStrength.deadlift_1rm && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-purple-700 dark:text-purple-300">Deadlift 1RM</span>
                                    <span className="text-lg font-black text-purple-900 dark:text-purple-100">{Number(latestStrength.deadlift_1rm).toFixed(2)}kg</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Tarjeta: Cinemática de Sprint */}
                {latestSprint && (
                    <div
                        onClick={() => setSelectedAssessment({ type: 'sprint', data: latestSprint })}
                        className="card bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950 dark:to-orange-900 p-6 rounded-2xl shadow-lg border-2 border-orange-200 dark:border-orange-800 cursor-pointer hover:scale-[1.02] transition-all"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Zap className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                                <h3 className="text-lg font-black text-orange-900 dark:text-orange-100">{t('assessments.sprint_kinematics')}</h3>
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedHistory({ type: 'sprint', data: sprintKinematics });
                                }}
                                className="px-3 py-1 bg-primary text-white rounded-lg text-[10px] font-black hover:bg-primary transition-colors uppercase"
                            >
                                {t('assessments.view_history')}
                            </button>
                        </div>
                        <p className="text-xs text-orange-700 dark:text-orange-300 mb-4">
                            {new Date(latestSprint.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                                <div className="text-center p-2 bg-orange-100 dark:bg-orange-900/50 rounded-lg">
                                    <p className="text-xs text-orange-700 dark:text-orange-300">{t('assessments.charts.left_short')}</p>
                                    <p className="text-sm font-black text-orange-900 dark:text-orange-100">
                                        {latestSprint.butt_kicking_left ? `${Number(latestSprint.butt_kicking_left).toFixed(2)}°` : '-'}
                                    </p>
                                </div>
                                <div className="text-center p-2 bg-orange-100 dark:bg-orange-900/50 rounded-lg">
                                    <p className="text-xs text-orange-700 dark:text-orange-300">{t('assessments.right')}</p>
                                    <p className="text-sm font-black text-orange-900 dark:text-orange-100">
                                        {latestSprint.butt_kicking_right ? `${Number(latestSprint.butt_kicking_right).toFixed(2)}°` : '-'}
                                    </p>
                                </div>
                            </div>
                            <p className="text-xs text-center text-orange-700 dark:text-orange-300">{t('assessments.butt_kicking')}</p>
                        </div>
                    </div>
                )}

                {/* Tarjeta: Pruebas de Salto */}
                {latestJump && (
                    <div
                        onClick={() => setSelectedAssessment({ type: 'jump', data: latestJump })}
                        className="card bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950 dark:to-emerald-900 p-6 rounded-2xl shadow-lg border-2 border-emerald-200 dark:border-emerald-800 cursor-pointer hover:scale-[1.02] transition-all"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <TrendingUp className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                                <h3 className="text-lg font-black text-emerald-900 dark:text-emerald-100">{t('assessments.jump_tests')}</h3>
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedHistory({ type: 'jump', data: jumpTests });
                                }}
                                className="px-3 py-1 bg-primary text-white rounded-lg text-[10px] font-black hover:bg-primary transition-colors uppercase"
                            >
                                {t('assessments.view_history')}
                            </button>
                        </div>
                        <p className="text-xs text-emerald-700 dark:text-emerald-300 mb-4">
                            {new Date(latestJump.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            {latestJump.cmj_height && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-emerald-700 dark:text-emerald-300">CMJ</span>
                                    <span className="text-lg font-black text-emerald-900 dark:text-emerald-100">{Number(latestJump.cmj_height).toFixed(2)}cm</span>
                                </div>
                            )}
                            {latestJump.sj_height && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-emerald-700 dark:text-emerald-300">SJ</span>
                                    <span className="text-lg font-black text-emerald-900 dark:text-emerald-100">{Number(latestJump.sj_height).toFixed(2)}cm</span>
                                </div>
                            )}
                            {latestJump.dj_height && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-emerald-700 dark:text-emerald-300">DJ</span>
                                    <span className="text-lg font-black text-emerald-900 dark:text-emerald-100">{Number(latestJump.dj_height).toFixed(2)}cm</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Tarjeta: Movilidad */}
                {latestMobility && (
                    <div
                        onClick={() => setSelectedAssessment({ type: 'mobility', data: latestMobility })}
                        className="card bg-gradient-to-br from-pink-50 to-pink-100 dark:from-pink-950 dark:to-pink-900 p-6 rounded-2xl shadow-lg border-2 border-pink-200 dark:border-pink-800 cursor-pointer hover:scale-[1.02] transition-all"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Heart className="w-6 h-6 text-pink-600 dark:text-pink-400" />
                                <h3 className="text-lg font-black text-pink-900 dark:text-pink-100">{t('assessments.mobility_title')}</h3>
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedHistory({ type: 'mobility', data: mobilityTests });
                                }}
                                className="px-3 py-1 bg-primary text-white rounded-lg text-[10px] font-black hover:bg-primary transition-colors uppercase"
                            >
                                {t('assessments.view_history')}
                            </button>
                        </div>
                        <p className="text-xs text-pink-700 dark:text-pink-300 mb-4">
                            {new Date(latestMobility.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            {latestMobility.hip_flexion_left && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-pink-700 dark:text-pink-300">{t('assessments.hip_flexion')}</span>
                                    <span className="text-lg font-black text-pink-900 dark:text-pink-100">{Number(latestMobility.hip_flexion_left).toFixed(2)}°</span>
                                </div>
                            )}
                            {latestMobility.lunge_test_left && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-pink-700 dark:text-pink-300">{t('assessments.dorsiflexion')}</span>
                                    <span className="text-lg font-black text-pink-900 dark:text-pink-100">{Number(latestMobility.lunge_test_left).toFixed(2)}°</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Tarjeta: Composición Corporal */}
                {latestBody && (
                    <div
                        onClick={() => setSelectedAssessment({ type: 'body', data: latestBody })}
                        className="card bg-gradient-to-br from-cyan-50 to-cyan-100 dark:from-cyan-950 dark:to-cyan-900 p-6 rounded-2xl shadow-lg border-2 border-cyan-200 dark:border-cyan-800 cursor-pointer hover:scale-[1.02] transition-all"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Scale className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
                                <h3 className="text-lg font-black text-cyan-900 dark:text-cyan-100">{t('assessments.body_comp')}</h3>
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedHistory({ type: 'body', data: bodyComposition });
                                }}
                                className="px-3 py-1 bg-primary text-white rounded-lg text-[10px] font-black hover:bg-primary transition-colors uppercase"
                            >
                                {t('assessments.view_history')}
                            </button>
                        </div>
                        <p className="text-xs text-cyan-700 dark:text-cyan-300 mb-4">
                            {new Date(latestBody.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-3 mt-4">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-white/40 dark:bg-black/20 p-3 rounded-xl border border-cyan-200/50">
                                    <p className="text-[10px] font-black uppercase text-cyan-600 mb-1">{t('assessments.charts.fat_carter')}</p>
                                    <p className="text-xl font-black text-cyan-900 dark:text-cyan-100">{Number(latestBody.carter_fat_percent || 0).toFixed(2)}%</p>
                                </div>
                                <div className="bg-white/40 dark:bg-black/20 p-3 rounded-xl border border-cyan-200/50">
                                    <p className="text-[10px] font-black uppercase text-cyan-600 mb-1">{t('assessments.charts.fat_faulkner')}</p>
                                    <p className="text-xl font-black text-cyan-900 dark:text-cyan-100">{Number(latestBody.faulkner_fat_percent || 0).toFixed(2)}%</p>
                                </div>
                            </div>

                            <div className="bg-white/40 dark:bg-black/20 p-3 rounded-xl border border-cyan-200/50">
                                <p className="text-[10px] font-black uppercase text-cyan-600 mb-1">{t('assessments.charts.variation_carter')}</p>
                                <p className={`text-xl font-black ${bodyComposition[1] && (Number(latestBody.carter_fat_percent) - Number(bodyComposition[1].carter_fat_percent)) > 0 ? 'text-red-500' : 'text-green-500'}`}>
                                    {bodyComposition[1]
                                        ? `${(Number(latestBody.carter_fat_percent) - Number(bodyComposition[1].carter_fat_percent)).toFixed(2)}%`
                                        : '--'}
                                </p>
                            </div>

                            <div className="flex justify-between items-center bg-white/40 dark:bg-black/20 p-3 rounded-xl border border-cyan-200/50">
                                <span className="text-xs font-bold text-cyan-700 dark:text-cyan-300">{t('assessments.charts.sum_6')}</span>
                                <span className="text-sm font-black text-cyan-900 dark:text-cyan-100">{Number(latestBody.skinfold_sum || 0).toFixed(2)} mm</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Tarjeta: VALD Performance */}
                {latestVald && (
                    <div
                        onClick={() => setSelectedAssessment({ type: 'vald', data: latestVald })}
                        className="card bg-gradient-to-br from-indigo-50 to-indigo-100 dark:from-indigo-950 dark:to-indigo-900 p-6 rounded-2xl shadow-lg border-2 border-indigo-200 dark:border-indigo-800 cursor-pointer hover:scale-[1.02] transition-all"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Gauge className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                                <h3 className="text-lg font-black text-indigo-900 dark:text-indigo-100">{t('assessments.vald_hub')}</h3>
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedHistory({ type: 'vald', data: cleanValdTests });
                                }}
                                className="px-3 py-1 bg-primary text-white rounded-lg text-[10px] font-black hover:bg-primary transition-colors uppercase"
                            >
                                {t('assessments.view_history')}
                            </button>
                        </div>
                        <p className="text-xs text-indigo-700 dark:text-indigo-300 mb-4">
                            {t('assessments.charts.latest')} {new Date(latestVald.test_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        {(() => {
                            const m = (latestVald.movement || '').toUpperCase()
                            const t_type = (latestVald.test_type || '').toUpperCase()
                            const unit = (t_type === 'JUMP' || ['CMJ', 'SJ', 'DJ', 'JUMP'].some(x => m.includes(x))) ? 'cm' :
                                (t_type === 'ROM' || ['FLEXI', 'EXTEN', 'ROM'].some(x => m.includes(x))) ? '°' : 'N'
                            return (
                                <div className="space-y-3">
                                    <div>
                                        <p className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300 mb-1">{latestVald.movement || latestVald.test_type}</p>
                                        <div className="flex items-center gap-4 bg-white/40 dark:bg-black/20 p-2 rounded-xl border border-indigo-200/50">
                                            <div className="flex-1 text-center">
                                                <p className="text-[9px] font-bold text-indigo-400 uppercase">{t('assessments.left')}</p>
                                                <p className="text-sm font-black">{(Number(latestVald.left_value) || 0).toFixed(2)}<span className="text-[8px] ml-0.5 opacity-60 font-bold">{unit}</span></p>
                                            </div>
                                            <div className="w-px h-6 bg-indigo-200" />
                                            <div className="flex-1 text-center">
                                                <p className="text-[9px] font-bold text-indigo-400 uppercase">{t('assessments.right')}</p>
                                                <p className="text-sm font-black">{(Number(latestVald.right_value) || 0).toFixed(2)}<span className="text-[8px] ml-0.5 opacity-60 font-bold">{unit}</span></p>
                                            </div>
                                            <div className="w-px h-6 bg-indigo-200" />
                                            <div className="flex-1 text-center">
                                                <p className="text-[9px] font-bold text-indigo-400 uppercase">Asim</p>
                                                <p className={`text-sm font-black ${Math.abs(Number(latestVald.imbalance_pct) || 0) > 15 ? 'text-red-500' : 'text-indigo-900 dark:text-white'}`}>
                                                    {(Number(latestVald.imbalance_pct) || 0).toFixed(2)}%
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )
                        })()}
                    </div>
                )}
            </div>

            {/* Gráficas de Evolución VALD */}
            {cleanValdTests.length > 0 && (
                <div className="space-y-6">
                    <h2 className="text-2xl font-black text-foreground tracking-tight mt-12 flex items-center gap-2">
                        <TrendingUp className="text-primary" />
                        {t('assessments.evolution_vald')}
                    </h2>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {Array.from(new Set(cleanValdTests.map((t: any) => t.movement || t.test_type))).map((testId) => {
                            const history = cleanValdTests.filter((t: any) => (t.movement || t.test_type) === testId).reverse()
                            if (history.length < 2) return null

                            const isJump = ['CMJ', 'SJ', 'DJ', 'Jump'].includes(testId || '') ||
                                history[0].test_type === 'Jump' ||
                                history[0].movement?.includes('Jump')

                            return (
                                <div key={`chart-${testId}`} className="card bg-card p-6 rounded-[2rem] shadow-lg border border-border">
                                    <h4 className="font-black text-slate-800 text-sm uppercase mb-4">{testId}</h4>
                                    <div className="h-64">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <LineChart data={history}>
                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                                <XAxis
                                                    dataKey="test_date"
                                                    tickFormatter={(val) => new Date(val).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}
                                                    tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                                                    axisLine={false}
                                                    tickLine={false}
                                                />
                                                <YAxis
                                                    tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                                                    tickFormatter={(val) => Number(val).toFixed(2)}
                                                    axisLine={false}
                                                    tickLine={false}
                                                />
                                                <Tooltip
                                                    labelFormatter={(val) => new Date(val).toLocaleDateString('es-ES')}
                                                    contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', padding: '12px', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                                    itemStyle={{ color: '#0f172a' }}
                                                    labelStyle={{ color: '#0f172a', fontWeight: 'bold', marginBottom: '4px' }}
                                                    formatter={(val: any) => {
                                                        const m = (testId || '').toUpperCase()
                                                        const t_type = (history[0].test_type || '').toUpperCase()
                                                        const unit = (t_type === 'JUMP' || ['CMJ', 'SJ', 'DJ', 'JUMP'].some(x => m.includes(x))) ? 'cm' :
                                                            (t_type === 'ROM' || ['FLEXI', 'EXTEN', 'ROM'].some(x => m.includes(x))) ? '°' : 'N'
                                                        return [`${Number(val).toFixed(2)} ${unit}`, '']
                                                    }}
                                                />
                                                <Legend iconType="circle" />
                                                {isJump ? (
                                                    <Line type="monotone" dataKey="left_value" name="Salto (cm)" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} />
                                                ) : (
                                                    <>
                                                        <Line type="monotone" dataKey="left_value" name="Izquierda" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
                                                        <Line type="monotone" dataKey="right_value" name="Derecha" stroke="#f97316" strokeWidth={3} dot={{ r: 4 }} />
                                                    </>
                                                )}
                                            </LineChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* Mensaje si no hay valoraciones */}
            {!latestField && !latestStrength && !latestSprint && !latestJump && !latestMobility && !latestBody && !latestVald && (
                <div className="text-center py-20">
                    <Activity className="w-16 h-16 mx-auto mb-4 opacity-20" />
                    <p className="text-xl font-bold text-muted-foreground mb-2">{t('assessments.empty.title')}</p>
                    <p className="text-muted-foreground mb-6">{t('assessments.empty.subtitle')}</p>
                    {can('assessments', 'create') && (
                        <Link
                            href="/assessments/new"
                            className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 rounded-xl transition-all shadow-lg font-semibold"
                        >
                            <Plus className="w-5 h-5" />
                            {t('assessments.new_btn')}
                        </Link>
                    )}
                </div>
            )}

            {/* Modal de Historial */}
            {selectedHistory && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedHistory(null)}>
                    <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto border border-white/20" onClick={(e) => e.stopPropagation()}>
                        <h3 className="text-xl font-black mb-4 uppercase tracking-tight">{t('assessments.modal.history_title')}</h3>
                        <div className="space-y-2">
                            {selectedHistory.data.map((item, idx) => {
                                const isBody = selectedHistory.type === 'body';
                                let variation = null;
                                if (isBody && selectedHistory.data[idx + 1]) {
                                    variation = Number(item.carter_fat_percent) - Number(selectedHistory.data[idx + 1].carter_fat_percent);
                                }

                                const itemDate = item.assessment_date || item.test_date || item.created_at
                                const dateValue = itemDate ? (typeof itemDate === 'string' ? itemDate.split('T')[0] : new Date(itemDate).toISOString().split('T')[0]) : ''

                                return (
                                    <div
                                        key={idx}
                                        className="p-4 bg-muted rounded-2xl border border-border/50 flex flex-col md:flex-row md:items-center justify-between cursor-pointer hover:bg-muted/80 transition-all gap-4 group"
                                        onClick={() => {
                                            setSelectedAssessment({ type: selectedHistory.type, data: item });
                                            setSelectedHistory(null);
                                        }}
                                    >
                                        <div className="flex flex-col">
                                            <p className="font-black text-sm">{new Date(item.assessment_date || item.test_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                                            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">{item.movement || item.type || selectedHistory.type}</p>
                                        </div>

                                        {isBody ? (
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 flex-1 md:ml-8">
                                                <div className="text-center md:text-left">
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Carter</p>
                                                    <p className="text-sm font-black text-cyan-600">{Number(item.carter_fat_percent).toFixed(2)}%</p>
                                                </div>
                                                <div className="text-center md:text-left">
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Faulkner</p>
                                                    <p className="text-sm font-black text-emerald-600">{Number(item.faulkner_fat_percent).toFixed(2)}%</p>
                                                </div>
                                                <div className="text-center md:text-left">
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Sum. 6</p>
                                                    <p className="text-sm font-black text-slate-900 dark:text-white">{Number(item.skinfold_sum).toFixed(2)}mm</p>
                                                </div>
                                                <div className="text-center md:text-left">
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Var.</p>
                                                    <p className={`text-sm font-black ${variation === null ? 'text-slate-400' : variation > 0 ? 'text-red-500' : 'text-green-500'}`}>
                                                        {variation !== null ? `${variation.toFixed(2)}%` : '--'}
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex gap-4">
                                                {(item.left_value || item.sprint_10m || item.cmj_height) && (
                                                    <div className="text-right">
                                                        <p className="text-[10px] text-muted-foreground uppercase">Resultado</p>
                                                        <p className="text-sm font-black text-primary">
                                                            {Number(item.left_value || item.sprint_10m || item.cmj_height).toFixed(2)}
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <div className="flex items-center gap-1">
                                            {can('assessments', 'update') && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        router.push(`/assessments/new?player=${player.id}&type=${selectedHistory.type}&date=${dateValue}`);
                                                    }}
                                                    className="opacity-0 group-hover:opacity-100 p-2 text-primary hover:bg-primary/10 rounded-xl transition-all"
                                                    title="Editar"
                                                >
                                                    <Edit2 size={16} />
                                                </button>
                                            )}
                                            {can('assessments', 'delete') && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDelete(item.id, selectedHistory.type);
                                                    }}
                                                    className="opacity-0 group-hover:opacity-100 p-2 text-rose-500 hover:bg-rose-500/10 rounded-xl transition-all"
                                                    title="Eliminar"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                        <button
                            onClick={() => setSelectedHistory(null)}
                            className="mt-6 w-full bg-primary text-primary-foreground py-3 rounded-xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all"
                        >
                            {t('assessments.modal.close')}
                        </button>
                    </div>
                </div>
            )}

            {/* Modal de Detalle (Ficha Completa) */}
            {selectedAssessment && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[60] p-4 md:p-10" onClick={() => setSelectedAssessment(null)}>
                    <div
                        className="bg-white dark:bg-slate-950 rounded-[3rem] shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden border border-white/10 flex flex-col animate-in fade-in zoom-in duration-300"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header Ficha */}
                        <div className="p-8 border-b border-border bg-gradient-to-r from-slate-50 to-white dark:from-slate-900 dark:to-slate-950 flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                    {selectedAssessment.type === 'body' ? 'Ficha de Composición Corporal' :
                                        selectedAssessment.type === 'mobility' ? 'Valoración de Movilidad y ROM' : 'Detalle de Valoración'}
                                </h2>
                                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mt-1">
                                    {new Date(selectedAssessment.data.assessment_date || selectedAssessment.data.test_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                                </p>
                            </div>
                            <div className="flex items-center gap-3">
                                {can('assessments', 'update') && (
                                    <button
                                        onClick={() => {
                                            const itemDate = selectedAssessment.data.assessment_date || selectedAssessment.data.test_date || selectedAssessment.data.created_at;
                                            const dateValue = itemDate ? (typeof itemDate === 'string' ? itemDate.split('T')[0] : new Date(itemDate).toISOString().split('T')[0]) : '';
                                            router.push(`/assessments/new?player=${player.id}&type=${selectedAssessment.type}&date=${dateValue}`);
                                        }}
                                        className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center hover:scale-110 transition-all shadow-lg"
                                        title="Editar"
                                    >
                                        <Edit2 size={20} />
                                    </button>
                                )}
                                <button
                                    onClick={() => setSelectedAssessment(null)}
                                    className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all text-slate-500"
                                >
                                    <ArrowLeft className="rotate-180" />
                                </button>
                            </div>
                        </div>

                        {/* Content Scrollable */}
                        <div className="flex-1 overflow-y-auto p-8 bg-slate-50/30 dark:bg-transparent">
                            {selectedAssessment.type === 'mobility' && (
                                <div className="space-y-8 pb-10">
                                    {(() => {
                                        const d = selectedAssessment.data;
                                        const getMobilityColorClass = (baseId: string, value: any) => {
                                            if (value === undefined || value === null || value === '') return 'bg-slate-100 dark:bg-slate-800/50';
                                            const numValue = parseFloat(value);

                                            if (['aspecto_postural', 'cinematic_lateral', 'cinematic_drop', 'cinematic_valgo', 'side_bend', 'cinematic_asimetria'].some(k => baseId.includes(k))) {
                                                if (value === 'SÍ') return 'bg-green-500 text-white';
                                                if (value === 'SÍ-') return 'bg-yellow-500 text-white';
                                                if (value === 'NO') return 'bg-red-500 text-white';
                                                return 'bg-slate-100 dark:bg-slate-800/50';
                                            }

                                            if (['toe_touch', 'global_extension', 'cinematic_single'].some(k => baseId.includes(k))) {
                                                if (value === 'OK') return 'bg-green-500 text-white';
                                                if (value === 'OK-') return 'bg-yellow-500 text-white';
                                                if (value === 'KO') return 'bg-red-500 text-white';
                                                return 'bg-slate-100 dark:bg-slate-800/50';
                                            }

                                            if (isNaN(numValue)) return 'bg-slate-100 dark:bg-slate-800/50';

                                            if (baseId.includes('hip_flexion')) {
                                                if (numValue < 90) return 'bg-red-500 text-white';
                                                if (numValue < 105) return 'bg-orange-500 text-white';
                                                if (numValue < 115) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('hip_ri_90') || baseId.includes('hip_re_90')) {
                                                if (numValue < 25) return 'bg-red-500 text-white';
                                                if (numValue < 30) return 'bg-orange-500 text-white';
                                                if (numValue < 35) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('hip_total_90')) {
                                                if (numValue < 60) return 'bg-red-500 text-white';
                                                if (numValue < 70) return 'bg-orange-500 text-white';
                                                if (numValue < 80) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('hip_kfot')) {
                                                if (numValue < 35) return 'bg-red-500 text-white';
                                                if (numValue < 40) return 'bg-orange-500 text-white';
                                                if (numValue < 45) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('hip_adduction')) {
                                                if (numValue < 10) return 'bg-red-500 text-white';
                                                if (numValue < 15) return 'bg-orange-500 text-white';
                                                if (numValue < 20) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('ake_test')) {
                                                if (numValue < 45) return 'bg-red-500 text-white';
                                                if (numValue < 55) return 'bg-orange-500 text-white';
                                                if (numValue < 60) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('hip_jurdan')) {
                                                if (numValue > 5) return 'bg-red-500 text-white';
                                                if (numValue >= 0) return 'bg-orange-500 text-white';
                                                if (numValue >= -10) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('knee_jurdan')) {
                                                if (numValue > 135) return 'bg-red-500 text-white';
                                                if (numValue > 125) return 'bg-orange-500 text-white';
                                                if (numValue >= 115) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('angle_jurdan')) {
                                                if (numValue < 45) return 'bg-red-500 text-white';
                                                if (numValue < 55) return 'bg-orange-500 text-white';
                                                if (numValue < 70) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('lunge_test')) {
                                                if (numValue < 20) return 'bg-red-500 text-white';
                                                if (numValue < 30) return 'bg-orange-500 text-white';
                                                if (numValue < 40) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            if (baseId.includes('ankle_sdt')) {
                                                if (numValue < 15) return 'bg-red-500 text-white';
                                                if (numValue < 25) return 'bg-orange-500 text-white';
                                                if (numValue < 30) return 'bg-yellow-500 text-white';
                                                return 'bg-green-500 text-white';
                                            }
                                            return 'bg-slate-100 dark:bg-slate-800/50';
                                        };

                                        return (
                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                                {/* Postural & Others */}
                                                <div className="space-y-6">
                                                    <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-border">
                                                        <h3 className="text-xs font-black uppercase text-pink-600 mb-4 tracking-widest flex items-center gap-2">
                                                            <Target size={16} /> Aspectos Posturales
                                                        </h3>
                                                        <div className="grid grid-cols-2 gap-2">
                                                            {[
                                                                { id: 'aspecto_postural_anterior_glide', name: t('assessments.mobility.anterior_glide') },
                                                                { id: 'aspecto_postural_anteversion_pelvica', name: t('assessments.mobility.pelvic_anteversion') },
                                                                { id: 'aspecto_postural_retroversion_pelvica', name: t('assessments.mobility.pelvic_retroversion') },
                                                                { id: 'aspecto_postural_hiperextension_rodillas', name: t('assessments.mobility.knee_hyperextension') },
                                                                { id: 'aspecto_postural_hipercifosis_toracica', name: t('assessments.mobility.thoracic_hyperkyphosis') },
                                                                { id: 'aspecto_postural_alteracion_frontal', name: t('assessments.mobility.frontal_alteration') },
                                                            ].map(item => (
                                                                <div key={item.id} className={`p-2 rounded-xl border border-border/50 flex flex-col items-center justify-center text-center ${getMobilityColorClass(item.id, d[item.id])}`}>
                                                                    <span className="text-[9px] font-bold uppercase opacity-70 mb-1">{item.name}</span>
                                                                    <span className="text-xs font-black">{d[item.id] || '-'}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-border">
                                                        <h3 className="text-xs font-black uppercase text-pink-600 mb-4 tracking-widest flex items-center gap-2">
                                                            <Activity size={16} /> Otras Movilidades
                                                        </h3>
                                                        <div className="space-y-2">
                                                            {[
                                                                { name: t('assessments.mobility.ake_test'), id: 'ake_test' },
                                                                { name: t('assessments.mobility.hip_jurdan'), id: 'hip_jurdan' },
                                                                { name: t('assessments.mobility.knee_jurdan'), id: 'knee_jurdan' },
                                                                { name: t('assessments.mobility.angle_jurdan'), id: 'angle_jurdan' },
                                                                { name: t('assessments.mobility.lunge_test'), id: 'lunge_test' },
                                                                { name: t('assessments.mobility.ankle_sdt'), id: 'ankle_sdt' },
                                                            ].map(item => (
                                                                <div key={item.id} className="grid grid-cols-3 gap-2 items-center">
                                                                    <span className="text-[10px] font-bold text-slate-500 uppercase">{item.name}</span>
                                                                    <div className={`p-2 rounded-xl text-center font-black text-xs ${getMobilityColorClass(`${item.id}_left`, d[`${item.id}_left`])}`}>
                                                                        L: {d[`${item.id}_left`] || '-'}
                                                                    </div>
                                                                    <div className={`p-2 rounded-xl text-center font-black text-xs ${getMobilityColorClass(`${item.id}_right`, d[`${item.id}_right`])}`}>
                                                                        R: {d[`${item.id}_right`] || '-'}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Hip Mobility & Cinematic */}
                                                <div className="space-y-6">
                                                    <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-border">
                                                        <h3 className="text-xs font-black uppercase text-indigo-600 mb-4 tracking-widest flex items-center gap-2">
                                                            <Heart size={16} /> Movilidad de Caderas
                                                        </h3>
                                                        <div className="space-y-2">
                                                            {[
                                                                { name: t('assessments.mobility.flexion'), id: 'hip_flexion' },
                                                                { name: t('assessments.mobility.ri_90'), id: 'hip_ri_90' },
                                                                { name: t('assessments.mobility.re_90'), id: 'hip_re_90' },
                                                                { name: t('assessments.mobility.ri_prone'), id: 'hip_ri_prono' },
                                                                { name: t('assessments.mobility.re_prone'), id: 'hip_re_prono' },
                                                                { name: t('assessments.mobility.total_90'), id: 'hip_total_90' },
                                                                { name: t('assessments.mobility.total_prone'), id: 'hip_total_prone' },
                                                                { name: t('assessments.mobility.kfot'), id: 'hip_kfot' },
                                                                { name: t('assessments.mobility.adduction'), id: 'hip_adduction' },
                                                            ].map(item => (
                                                                <div key={item.id} className="grid grid-cols-3 gap-2 items-center">
                                                                    <span className="text-[10px] font-bold text-slate-500 uppercase">{item.name}</span>
                                                                    <div className={`p-2 rounded-xl text-center font-black text-xs ${getMobilityColorClass(`${item.id}_left`, d[`${item.id}_left`])}`}>
                                                                        {d[`${item.id}_left`] || '-'}°
                                                                    </div>
                                                                    <div className={`p-2 rounded-xl text-center font-black text-xs ${getMobilityColorClass(`${item.id}_right`, d[`${item.id}_right`])}`}>
                                                                        {d[`${item.id}_right`] || '-'}°
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-border">
                                                        <h3 className="text-xs font-black uppercase text-indigo-600 mb-4 tracking-widest flex items-center gap-2">
                                                            <Zap size={16} /> Aspectos Cinemáticos
                                                        </h3>
                                                        <div className="grid grid-cols-2 gap-3">
                                                            {[
                                                                { id: 'cinematic_lateral_swift_sdt', name: 'Lat. Swift' },
                                                                { id: 'cinematic_drop_pelvico_sdt', name: 'Pelvic Drop' },
                                                                { id: 'cinematic_valgo_rodilla_sdt', name: 'Valgo Rod.' },
                                                            ].map(item => (
                                                                <div key={item.id} className="col-span-2 grid grid-cols-3 gap-2 items-center">
                                                                    <span className="text-[9px] font-black uppercase text-slate-400">{item.name}</span>
                                                                    <div className={`p-1.5 rounded-lg text-center font-black text-[10px] ${getMobilityColorClass(`${item.id}_left`, d[`${item.id}_left`])}`}>L: {d[`${item.id}_left`] || '-'}</div>
                                                                    <div className={`p-1.5 rounded-lg text-center font-black text-[10px] ${getMobilityColorClass(`${item.id}_right`, d[`${item.id}_right`])}`}>R: {d[`${item.id}_right`] || '-'}</div>
                                                                </div>
                                                            ))}
                                                            <div className="col-span-2 h-px bg-border my-1" />
                                                            {[
                                                                { id: 'toe_touch', name: t('assessments.mobility.toe_touch') },
                                                                { id: 'global_extension', name: t('assessments.mobility.global_extension') },
                                                                { id: 'cinematic_asimetria_side_bend', name: 'Asim. Side Bend' },
                                                            ].map(item => (
                                                                <div key={item.id} className={`p-2 rounded-xl border border-border/50 flex flex-col items-center justify-center text-center ${getMobilityColorClass(item.id, d[item.id])}`}>
                                                                    <span className="text-[9px] font-bold uppercase opacity-70 mb-1">{item.name}</span>
                                                                    <span className="text-xs font-black">{d[item.id] || '-'}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    {/* Observaciones */}
                                    {selectedAssessment.data.notes && (
                                        <div className="bg-slate-100 dark:bg-slate-900 p-6 rounded-3xl border border-border">
                                            <h3 className="text-[10px] font-black uppercase text-slate-400 mb-4 tracking-widest">Notas de valoración</h3>
                                            <p className="text-sm text-slate-600 dark:text-slate-300 italic">"{selectedAssessment.data.notes}"</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {selectedAssessment.type === 'body' && (
                                <div className="space-y-8 pb-10">
                                    {/* Grid Principal */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        {/* Col 1: Antropometría */}
                                        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-border">
                                            <h3 className="text-[10px] font-black uppercase text-cyan-600 mb-4 tracking-widest">Antropometría</h3>
                                            <div className="space-y-4">
                                                <div className="flex justify-between items-end border-b border-border pb-2">
                                                    <span className="text-xs font-bold text-slate-400">Peso</span>
                                                    <span className="text-lg font-black">{Number(selectedAssessment.data.weight).toFixed(2)} <span className="text-[10px] text-slate-400">kg</span></span>
                                                </div>
                                                <div className="flex justify-between items-end border-b border-border pb-2">
                                                    <span className="text-xs font-bold text-slate-400">Talla</span>
                                                    <span className="text-lg font-black">{Number(selectedAssessment.data.height).toFixed(2)} <span className="text-[10px] text-slate-400">cm</span></span>
                                                </div>
                                                <div className="flex justify-between items-end border-b border-border pb-2">
                                                    <span className="text-xs font-bold text-slate-400">IMC</span>
                                                    <span className="text-lg font-black">{Number(selectedAssessment.data.bmi).toFixed(2)}</span>
                                                </div>
                                                <div className="flex justify-between items-end">
                                                    <span className="text-xs font-bold text-slate-400">I. Ponderal</span>
                                                    <span className="text-lg font-black">{Number(selectedAssessment.data.ponderal_index).toFixed(2)}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Col 2: Pliegues */}
                                        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-border">
                                            <h3 className="text-[10px] font-black uppercase text-cyan-600 mb-4 tracking-widest">Pliegues (mm)</h3>
                                            <div className="grid grid-cols-2 gap-4">
                                                {[
                                                    { label: 'Tríceps', val: selectedAssessment.data.skinfold_triceps_mean },
                                                    { label: 'Subesc.', val: selectedAssessment.data.skinfold_subscapular_mean },
                                                    { label: 'Supraesp.', val: selectedAssessment.data.skinfold_suprailiac_mean },
                                                    { label: 'Abdom.', val: selectedAssessment.data.skinfold_abdominal_mean },
                                                    { label: 'Muslo F.', val: selectedAssessment.data.skinfold_thigh_anterior_mean },
                                                    { label: 'Pierna M.', val: selectedAssessment.data.skinfold_medial_calf_mean },
                                                ].map((p, i) => (
                                                    <div key={i} className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl text-center">
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase">{p.label}</p>
                                                        <p className="text-sm font-black">{Number(p.val || 0).toFixed(2)}</p>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="mt-4 pt-4 border-t border-border flex justify-between items-center text-primary">
                                                <span className="text-[10px] font-black uppercase">Sumatorio 6</span>
                                                <span className="text-xl font-black">{Number(selectedAssessment.data.skinfold_sum).toFixed(2)} mm</span>
                                            </div>
                                        </div>

                                        {/* Col 3: Objetivos */}
                                        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-border">
                                            <h3 className="text-[10px] font-black uppercase text-cyan-600 mb-4 tracking-widest">Objetivos (10%)</h3>
                                            <div className="space-y-4">
                                                <div className="bg-primary/50/10 p-4 rounded-2xl border border-primary/50/20">
                                                    <p className="text-[9px] font-black text-primary uppercase mb-1 text-center">KG a Perder</p>
                                                    <p className="text-2xl font-black text-primary text-center">{selectedAssessment.data.kg_to_lose} kg</p>
                                                </div>
                                                <div className="bg-orange-500/10 p-4 rounded-2xl border border-orange-500/20">
                                                    <p className="text-[9px] font-black text-orange-600 uppercase mb-1 text-center">MM a Perder</p>
                                                    <p className="text-2xl font-black text-orange-700 text-center">{selectedAssessment.data.mm_to_lose} mm</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Comparativa Fórmulas */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] shadow-lg border border-border relative overflow-hidden">
                                            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/50/5 rounded-full -mr-16 -mt-16 blur-3xl"></div>
                                            <h4 className="text-sm font-black text-primary uppercase tracking-[0.2em] mb-6 flex items-center justify-between">
                                                Fórmula de Carter
                                                <div className="text-slate-900 dark:text-white flex items-baseline gap-1">
                                                    <span className="text-2xl font-black">{Number(selectedAssessment.data.carter_fat_percent || 0).toFixed(2)}%</span>
                                                    <span className="text-[10px] font-bold uppercase opacity-60">grasa</span>
                                                </div>
                                            </h4>
                                            <div className="grid grid-cols-2 gap-6">
                                                {[
                                                    { label: 'Masa Grasa', val: selectedAssessment.data.carter_fat_kg, pct: selectedAssessment.data.carter_fat_percent },
                                                    { label: 'Masa Muscular', val: selectedAssessment.data.carter_muscle_kg, pct: selectedAssessment.data.carter_muscle_percent },
                                                    { label: 'Masa Ósea', val: selectedAssessment.data.carter_bone_kg, pct: selectedAssessment.data.carter_bone_percent },
                                                    { label: 'Residual', val: selectedAssessment.data.carter_residual_kg, pct: selectedAssessment.data.carter_residual_percent },
                                                ].map((item, idx) => (
                                                    <div key={idx} className="space-y-0.5">
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{item.label}</p>
                                                        <p className="text-xl font-black text-primary">{Number(item.pct || 0).toFixed(2)}%</p>
                                                        <p className="text-[10px] font-bold text-slate-500">{Number(item.val || 0).toFixed(2)} <span className="font-medium text-slate-400">kg</span></p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Faulkner */}
                                        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] shadow-lg border border-border relative overflow-hidden">
                                            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full -mr-16 -mt-16 blur-3xl"></div>
                                            <h4 className="text-sm font-black text-emerald-600 uppercase tracking-[0.2em] mb-6 flex items-center justify-between">
                                                Fórmula de Faulkner
                                                <div className="text-slate-900 dark:text-white flex items-baseline gap-1">
                                                    <span className="text-2xl font-black">{Number(selectedAssessment.data.faulkner_fat_percent || 0).toFixed(2)}%</span>
                                                    <span className="text-[10px] font-bold uppercase opacity-60">grasa</span>
                                                </div>
                                            </h4>
                                            <div className="grid grid-cols-2 gap-6">
                                                {[
                                                    { label: 'Masa Grasa', val: selectedAssessment.data.faulkner_fat_kg, pct: selectedAssessment.data.faulkner_fat_percent },
                                                    { label: 'Masa Muscular', val: selectedAssessment.data.faulkner_muscle_kg, pct: selectedAssessment.data.faulkner_muscle_percent },
                                                    { label: 'Masa Ósea', val: selectedAssessment.data.faulkner_bone_kg, pct: selectedAssessment.data.faulkner_bone_percent },
                                                    { label: 'Residual', val: selectedAssessment.data.faulkner_residual_kg, pct: selectedAssessment.data.faulkner_residual_percent },
                                                ].map((item, idx) => (
                                                    <div key={idx} className="space-y-0.5">
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{item.label}</p>
                                                        <p className="text-xl font-black text-emerald-600">{Number(item.pct || 0).toFixed(2)}%</p>
                                                        <p className="text-[10px] font-bold text-slate-500">{Number(item.val || 0).toFixed(2)} <span className="font-medium text-slate-400">kg</span></p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Observaciones */}
                                    {selectedAssessment.data.notes && (
                                        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-border">
                                            <h3 className="text-[10px] font-black uppercase text-slate-400 mb-4 tracking-widest">Observaciones Clínicas</h3>
                                            <p className="text-sm text-slate-600 dark:text-slate-300 italic">"{selectedAssessment.data.notes}"</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Detalle genérico para otros tests */}
                            {selectedAssessment.type !== 'body' && (
                                <div className="p-8 space-y-8">
                                    {selectedAssessment.data.device === 'Dynamo' ? (
                                        <div className="bg-slate-100 dark:bg-slate-900 p-8 rounded-[2rem] border border-border">
                                            <h3 className="text-xs font-black uppercase text-indigo-600 mb-6 flex items-center gap-2">
                                                <Activity size={18} /> FICHA DYNAMO - {selectedAssessment.data.raw_metrics?.Tipo || selectedAssessment.data.test_type}
                                            </h3>
                                            <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                                                {selectedAssessment.data.raw_metrics ? (
                                                    Object.entries(selectedAssessment.data.raw_metrics).map(([key, value]) => (
                                                        <div key={key} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-border/50 shadow-sm">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase mb-1 truncate">{key}</p>
                                                            <p className="text-xl font-black">
                                                                {typeof value === 'number' ? Number(value).toFixed(2) : String(value)}
                                                                {key.includes('(N)') ? ' N' : key.includes('(º)') ? ' º' : key.includes('(%)') ? '%' : ''}
                                                            </p>
                                                        </div>
                                                    ))
                                                ) : (
                                                    // Fallback si no hay raw_metrics estructurado
                                                    <>
                                                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-border/50 shadow-sm">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Region</p>
                                                            <p className="text-xl font-black">{selectedAssessment.data.body_region || '-'}</p>
                                                        </div>
                                                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-border/50 shadow-sm">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase mb-1">L Max</p>
                                                            <p className="text-xl font-black">{Number(selectedAssessment.data.left_value).toFixed(2)}</p>
                                                        </div>
                                                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-border/50 shadow-sm">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase mb-1">R Max</p>
                                                            <p className="text-xl font-black">{Number(selectedAssessment.data.right_value).toFixed(2)}</p>
                                                        </div>
                                                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-border/50 shadow-sm">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Asimetría</p>
                                                            <p className="text-xl font-black">{Number(selectedAssessment.data.imbalance_pct).toFixed(2)}%</p>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="bg-slate-100 dark:bg-slate-900 p-8 rounded-[2rem] border border-border">
                                            <h3 className="text-xs font-black uppercase text-primary mb-6 flex items-center gap-2">
                                                <Activity size={18} /> Resultados de la Prueba - {selectedAssessment.data.device}
                                            </h3>
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                                {Object.entries(selectedAssessment.data).map(([key, value]) => {
                                                    if (['id', 'player_id', 'assessment_date', 'test_date', 'created_at', 'updated_at', 'notes', 'category', 'is_unilateral', 'test_type_name', 'raw_metrics'].includes(key)) return null;
                                                    if (value === null || value === undefined) return null;
                                                    return (
                                                        <div key={key} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-border/50 shadow-sm">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase mb-1 truncate" title={key}>{key.replace(/_/g, ' ')}</p>
                                                            <p className="text-xl font-black">
                                                                {typeof value === 'number' ? Number(value).toFixed(2) : String(value)}
                                                            </p>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {selectedAssessment.data.notes && (
                                        <div className="bg-amber-50 dark:bg-amber-950/20 p-6 rounded-2xl border border-amber-200/50">
                                            <h4 className="text-[10px] font-black uppercase text-amber-600 mb-2">Observaciones</h4>
                                            <p className="text-sm font-medium italic">"{selectedAssessment.data.notes}"</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Footer Ficha */}
                        <div className="p-6 border-t border-border bg-slate-50 dark:bg-slate-900 flex justify-between items-center px-10">
                            <button
                                onClick={() => {
                                    const dataMap: Record<string, any[]> = {
                                        body: bodyComposition,
                                        mobility: mobilityTests,
                                        field: fieldTests,
                                        strength: strengthTests,
                                        jump: jumpTests,
                                        sprint: sprintKinematics,
                                        vald: valdTests
                                    };
                                    setSelectedHistory({ type: selectedAssessment.type, data: dataMap[selectedAssessment.type] || [] });
                                    setSelectedAssessment(null);
                                }}
                                className="text-xs font-black uppercase text-primary hover:underline"
                            >
                                Ver Historial Completo
                            </button>
                            <button
                                onClick={() => setSelectedAssessment(null)}
                                className="px-10 py-3 bg-slate-900 dark:bg-white dark:text-slate-900 text-white rounded-2xl font-black uppercase tracking-widest hover:scale-105 transition-all text-sm shadow-xl"
                            >
                                Cerrar Ficha
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
