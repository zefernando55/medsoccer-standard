'use client'

import { useState, useMemo } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import Link from 'next/link'
import {
    Activity, ArrowLeft, TrendingUp, Shield,
    ChevronRight, Calendar, Users, Zap,
    BarChart3, LayoutGrid, List
} from 'lucide-react'
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, Legend,
    BarChart, Bar, Cell
} from 'recharts'
import SyncButton from './SyncButton'
import VALDImport from './VALDImport'
import { useRouter } from 'next/navigation'
import { usePermissions } from '@/hooks/usePermissions'

interface Player {
    id: string
    name: string
    photo_url: string | null
    number: number
}

interface VALDTest {
    id: string
    player_id: string
    test_date: string
    test_time: string
    device: string
    test_type: string
    movement: string
    left_value: number
    right_value: number
    left_avg?: number
    right_avg?: number
    max_value?: number
    mean_value?: number
    imbalance_pct: number
    l_max_rom?: number
    r_max_rom?: number
    l_avg_rom?: number
    r_avg_rom?: number
    rom_asymmetry?: number
    body_region?: string
    is_aggregated?: boolean
    raw_metrics?: any
}

interface VALDHubProps {
    valdTests: VALDTest[]
    players: Player[]
    organizationId: string
}

export default function VALDHub({ valdTests, players, organizationId }: VALDHubProps) {
    const { t } = useI18n()
    const router = useRouter()
    const { can } = usePermissions()
    const [selectedMetric, setSelectedMetric] = useState<'max' | 'avg' | 'rfd' | 'impulse'>('max')
    const [aggMode, setAggMode] = useState<'max' | 'mean'>('max')

    const VALD_METRICS = [
        { id: 'max', label: t('vald.peak_max'), key_l: 'left_value', key_r: 'right_value', team_key_l: 'left', team_key_r: 'right' },
        { id: 'avg', label: t('vald.mean_mode'), key_l: 'left_avg', key_r: 'right_avg', team_key_l: 'avg_left', team_key_r: 'avg_right' },
        { id: 'rfd', label: t('vald.rfd'), key_l: 'left_rfd', key_r: 'right_rfd', team_key_l: 'avg_rfd_l', team_key_r: 'avg_rfd_r' },
        { id: 'impulse', label: t('vald.impulse'), key_l: 'left_impulse', key_r: 'right_impulse', team_key_l: 'avg_imp_l', team_key_r: 'avg_imp_r' },
    ]

    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
    const [selectedMovement, setSelectedMovement] = useState<string | null>(null)
    const [selectedTest, setSelectedTest] = useState<VALDTest | null>(null)

    // Agrupar tests por movimiento (La "Separación en Tablas" lógica)
    const groupedTests = useMemo(() => {
        const groups: Record<string, VALDTest[]> = {}
        valdTests.forEach(test => {
            const move = test.movement || 'General'
            if (!groups[move]) groups[move] = []
            groups[move].push(test)
        })
        return groups
    }, [valdTests])

    const movements = useMemo(() => {
        const priority: Record<string, number> = { 'FORCEFRAME': 1, 'FORCEDECKS': 2, 'DYNAMO': 3 }
        return Object.keys(groupedTests).sort((a, b) => {
            const devA = (groupedTests[a][0]?.device || '').toUpperCase()
            const devB = (groupedTests[b][0]?.device || '').toUpperCase()
            const pA = priority[devA] || 99
            const pB = priority[devB] || 99
            if (pA !== pB) return pA - pB
            return a.localeCompare(b)
        })
    }, [groupedTests])

    // Datos para la vista de detalle de un movimiento
    const movementDetails = useMemo(() => {
        if (!selectedMovement) return null
        const tests = groupedTests[selectedMovement] || []
        if (tests.length === 0) return { tests: [], evolution: [] }

        // Forzar uso de claves 'avg' si aggMode es 'mean' para que el gráfico cambie realmente
        const effectiveMetricId = (selectedMetric === 'max' && aggMode === 'mean') ? 'avg' : selectedMetric
        const metricKeyL = VALD_METRICS.find(m => m.id === effectiveMetricId)?.key_l || 'left_value'
        const metricKeyR = VALD_METRICS.find(m => m.id === effectiveMetricId)?.key_r || 'right_value'

        // Evolución media del equipo
        const evolution = Array.from(new Set(tests.map(t => t.test_date)))
            .sort()
            .map(date => {
                const dayTests = tests.filter(t => t.test_date === date)

                // Usamos el máximo para cada pierna en ese día. 
                const maxLeft = dayTests.reduce((max, t) => Math.max(max, Number((t as any)[metricKeyL]) || 0), 0)
                const maxRight = dayTests.reduce((max, t) => Math.max(max, Number((t as any)[metricKeyR]) || 0), 0)
                const maxImbalance = dayTests.reduce((max, t) => Math.max(max, Math.abs(Number(t.imbalance_pct) || 0)), 0)

                // Priorizamos datos agregados si existen
                const manualMax = dayTests.reduce((max, t) => Math.max(max, Number((t as any).max_value) || 0), 0)
                const manualMean = dayTests.reduce((max, t) => Math.max(max, Number((t as any).mean_value) || 0), 0)

                let finalVal = Math.max(maxLeft, maxRight)
                if (selectedMetric === 'max' && aggMode === 'max' && manualMax > 0) finalVal = manualMax
                if (selectedMetric === 'max' && aggMode === 'mean' && manualMean > 0) finalVal = manualMean
                if (selectedMetric === 'avg' && manualMean > 0) finalVal = manualMean

                return {
                    date: new Date(date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
                    left: Number(maxLeft.toFixed(1)),
                    right: Number(maxRight.toFixed(1)),
                    val: Number(finalVal.toFixed(1)),
                    imbalance: Number(maxImbalance.toFixed(1))
                }
            })

        return { tests, evolution }
    }, [selectedMovement, groupedTests, selectedMetric])
    const getUnit = (test: any) => {
        if (!test) return 'N'
        const type = (test.test_type || '').toUpperCase()
        const movement = (test.movement || '').toUpperCase()
        const device = (test.device || '').toUpperCase()

        const isJump = type === 'JUMP' || ['CMJ', 'SJ', 'ABALAKOV', 'ABCMJ', 'SLDJ', 'DJ', 'DROP'].some(m => movement.includes(m))
        const isROM = type === 'ROM' || (device === 'DYNAMO' && (movement.includes('ROM') || type.includes('MOBILITY')))

        if (isJump && (selectedMetric === 'max' || selectedMetric === 'avg')) return 'cm'
        if (isROM && (selectedMetric === 'max' || selectedMetric === 'avg')) return '°'

        if (selectedMetric === 'rfd') return 'N/s'
        if (selectedMetric === 'impulse') return 'N·s'

        return 'N'
    }

    const getMetricLabel = (test?: any) => {
        if (selectedMetric !== 'max') return VALD_METRICS.find(m => m.id === selectedMetric)?.label || ''
        if (!test) return t('vald.peak_max')
        const type = (test.test_type || '').toUpperCase()
        const move = (test.movement || '').toUpperCase()
        if (type === 'JUMP' || ['CMJ', 'SJ', 'ABALAKOV', 'ABCMJ', 'SLDJ', 'DJ', 'DROP'].some(m => move.includes(m))) return t('vald.jump_height')
        if (type === 'ROM' || move.includes('ROM')) return t('vald.mobility')
        return t('vald.peak_max_short')
    }

    if (selectedMovement && movementDetails) {
        const isJump = ['JUMP', 'CMJ', 'SJ', 'ABALAKOV', 'ABCMJ', 'SLDJ', 'DJ', 'DROP'].some(m => selectedMovement.toUpperCase().includes(m))
        const lastEvolution = movementDetails.evolution[movementDetails.evolution.length - 1] || { left: 0, right: 0, imbalance: 0 }
        const unit = getUnit(movementDetails.tests[0])
        // The metricKeyL and metricKeyR here should reflect the selectedMetric, not necessarily the effectiveMetricId from useMemo
        // as the display of individual tests might not be aggregated in the same way as the evolution chart.
        const metricKeyL = VALD_METRICS.find(m => m.id === selectedMetric)?.key_l || 'left_value'
        const metricKeyR = VALD_METRICS.find(m => m.id === selectedMetric)?.key_r || 'right_value'

        const currentMonth = new Date().getMonth()
        const currentYear = new Date().getFullYear()
        const monthlyTestsCount = valdTests.filter(t => {
            const isTestJump = t.test_type === 'Jump' || ['CMJ', 'SJ', 'ABALAKOV', 'ABCMJ', 'SLDJ', 'DJ', 'DROP'].some(m => (t.movement || '').toUpperCase().includes(m))
            const d = new Date(t.test_date)
            return isTestJump && d.getMonth() === currentMonth && d.getFullYear() === currentYear
        }).length

        return (
            <div className="space-y-8 animate-fade-in pb-20">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <button
                        onClick={() => setSelectedMovement(null)}
                        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-bold group"
                    >
                        <ArrowLeft className="group-hover:-translate-x-1 transition-transform" />
                        {t('vald.back_to_hub')}
                    </button>

                    {/* Parameter Selector */}
                    <div className="flex flex-wrap gap-2 p-1 bg-muted/50 rounded-2xl w-fit">
                        {VALD_METRICS.map((m) => {
                            const label = m.id === 'max' ? getMetricLabel(movementDetails.tests[0]) : m.label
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
                </div>

                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h1 className="text-4xl font-black text-foreground tracking-tight">{selectedMovement}</h1>
                        <p className="text-muted-foreground font-medium uppercase tracking-widest text-xs mt-2">
                            {t('vald.detailed_analysis')}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Gráfica de Evolución */}
                    <div className="lg:col-span-2 card bg-card p-8 rounded-[2.5rem] border border-border shadow-xl min-h-[400px]">
                        <div className="flex items-center justify-between mb-8">
                            <h3 className="text-lg font-black flex items-center gap-2">
                                <TrendingUp className="text-indigo-600" />
                                {t('vald.team_evolution')} ({unit})
                            </h3>
                            <div className="flex gap-1 p-1 bg-muted rounded-xl">
                                <button
                                    onClick={() => setAggMode('max')}
                                    className={`px-3 py-1.5 text-[10px] font-black uppercase rounded-lg transition-all ${aggMode === 'max' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}
                                >
                                    {t('vald.max_mode')}
                                </button>
                                <button
                                    onClick={() => setAggMode('mean')}
                                    className={`px-3 py-1.5 text-[10px] font-black uppercase rounded-lg transition-all ${aggMode === 'mean' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}
                                >
                                    {t('vald.mean_mode')}
                                </button>
                            </div>
                        </div>
                        <div className="h-80">
                            {movementDetails.evolution.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    {isJump ? (
                                        <BarChart data={movementDetails.evolution}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                            <XAxis
                                                dataKey="date"
                                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                                                axisLine={false}
                                                tickLine={false}
                                            />
                                            <YAxis
                                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                                                axisLine={false}
                                                tickLine={false}
                                            />
                                            <Tooltip
                                                contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                                            />
                                            <Bar dataKey="val" fill="#f97316" radius={[10, 10, 0, 0]} name={aggMode === 'max' ? t('vald.team_max') : t('vald.team_mean')} />
                                        </BarChart>
                                    ) : (
                                        <LineChart data={movementDetails.evolution}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                            <XAxis
                                                dataKey="date"
                                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                                                axisLine={false}
                                                tickLine={false}
                                            />
                                            <YAxis
                                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                                                axisLine={false}
                                                tickLine={false}
                                            />
                                            <Tooltip
                                                contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                                            />
                                            <Legend />
                                            <Line type="monotone" dataKey="left" stroke="#3b82f6" strokeWidth={4} dot={{ r: 6 }} name={t('vald.avg_left')} />
                                            <Line type="monotone" dataKey="right" stroke="#f97316" strokeWidth={4} dot={{ r: 6 }} name={t('vald.avg_right')} />
                                            <Line type="monotone" dataKey="val" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4 }} name={aggMode === 'max' ? t('vald.day_max') : t('vald.day_mean')} />
                                        </LineChart>
                                    )}
                                </ResponsiveContainer>
                            ) : (
                                <div className="h-full flex items-center justify-center bg-muted/20 rounded-2xl border-2 border-dashed border-border">
                                    <p className="text-muted-foreground font-bold">Sin datos históricos suficientes</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Resumen Lateral */}
                    <div className="space-y-6">
                        <div className={`card p-6 rounded-[2rem] shadow-lg text-white ${isJump ? 'bg-blue-600 shadow-blue-500/20' : 'bg-orange-600 shadow-orange-500/20'}`}>
                            <p className="text-[10px] font-black uppercase opacity-70 mb-1">{t('vald.last_team_mean')}</p>
                            <p className="text-4xl font-black">{lastEvolution.right} {unit}</p>
                            {!isJump && (
                                <div className="mt-4 flex items-center gap-2 text-xs font-bold bg-white/10 w-fit px-3 py-1 rounded-full">
                                    <Activity size={14} /> {t('vald.right_leg')}
                                </div>
                            )}
                        </div>

                        {isJump && (
                            <div className="card bg-white p-6 rounded-[2rem] shadow-xl border border-border/50">
                                <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">{t('vald.total_jumps_month')}</p>
                                <p className="text-4xl font-black text-foreground">{monthlyTestsCount}</p>
                                <div className="mt-4 flex items-center gap-2 text-xs font-bold text-indigo-600 bg-indigo-50 w-fit px-3 py-1 rounded-full border border-indigo-100/50">
                                    <Zap size={14} className="fill-indigo-600" /> {t('vald.group_performance')}
                                </div>
                            </div>
                        )}
                        {!isJump && (
                            <div className="card bg-blue-600 text-white p-6 rounded-[2rem] shadow-lg shadow-blue-500/20">
                                <p className="text-[10px] font-black uppercase opacity-70 mb-1">{t('vald.avg_asymmetry')}</p>
                                <p className="text-4xl font-black">{lastEvolution.imbalance}%</p>
                                <div className="mt-4 flex items-center gap-2 text-xs font-bold bg-white/10 w-fit px-3 py-1 rounded-full">
                                    <Shield size={14} /> {t('vald.alert')} {lastEvolution.imbalance > 15 ? t('vald.critical') : t('vald.normal')}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Tabla de Resultados (La "Tabla por test" solicitada) */}
                <div className="card bg-card border border-border rounded-[2.5rem] shadow-2xl overflow-hidden">
                    <div className="p-8 border-b border-border flex justify-between items-center bg-muted/30">
                        <h3 className="text-xl font-black flex items-center gap-3">
                            <LayoutGrid className="text-indigo-600" />
                            {t('vald.individual_results')}
                        </h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-900/50 text-[10px] font-black uppercase tracking-widest text-slate-400 border-b border-border">
                                <tr>
                                    <th className="p-6 text-left">{t('vald.player')}</th>
                                    <th className="p-6 text-center">{t('vald.date')}</th>
                                    <th className="p-6 text-center">{t('vald.movement')}</th>
                                    {isJump ? (
                                        <>
                                            <th className="p-6 text-center">{t('vald.peak')} (cm)</th>
                                            <th className="p-6 text-center">{t('vald.mean')} (cm)</th>
                                        </>
                                    ) : (
                                        <>
                                            <th className="p-6 text-center">{t('vald.region_type')}</th>
                                            <th className="p-6 text-center">{t('vald.l_r_peak')}</th>
                                            <th className="p-6 text-center">{t('vald.l_r_mean')}</th>
                                            <th className="p-6 text-center">{t('vald.asymmetry_short')}</th>
                                        </>
                                    )}
                                    <th className="p-6 text-center">{t('vald.device_short')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                                {movementDetails.tests.map(test => {
                                    const player = players.find(p => p.id === test.player_id)
                                    const testUnit = getUnit(test)
                                    const isDynamo = test.device?.toUpperCase() === 'DYNAMO'

                                    return (
                                        <tr
                                            key={test.id}
                                            onClick={() => setSelectedTest(test)}
                                            className="hover:bg-muted/40 transition-all cursor-pointer group"
                                        >
                                            <td className="p-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center font-black text-indigo-600">
                                                        {player?.number || '?'}
                                                    </div>
                                                    <div>
                                                        <p className="font-black text-sm group-hover:text-indigo-600 transition-colors uppercase">{player?.name || t('vald.unknown')}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-6 text-sm font-medium text-center text-slate-500">
                                                {test.test_date}
                                            </td>
                                            <td className="p-6 text-sm font-bold text-center">
                                                <p className="font-black text-indigo-600 uppercase tracking-tight">{test.movement}</p>
                                            </td>
                                            {isJump ? (
                                                (() => {
                                                    const peakVal = (test.max_value && Number(test.max_value) > 0)
                                                        ? Number(test.max_value)
                                                        : Math.max(Number(test.left_value) || 0, Number(test.right_value) || 0);
                                                    
                                                    // Calcular la media de los saltos de ese día para ese jugador
                                                    const playerTestsForDay = movementDetails.tests.filter(
                                                        t => t.player_id === test.player_id && t.test_date === test.test_date
                                                    );
                                                    const meanVal = (test.mean_value && Number(test.mean_value) > 0)
                                                        ? Number(test.mean_value)
                                                        : (playerTestsForDay.reduce((sum, t) => {
                                                            const val = Math.max(Number(t.left_value) || 0, Number(t.right_value) || 0);
                                                            return sum + val;
                                                        }, 0) / (playerTestsForDay.length || 1));

                                                    return (
                                                        <>
                                                            <td className="p-6 text-center font-mono font-bold text-orange-600 bg-orange-500/5 transition-colors">
                                                                {Number(peakVal).toFixed(1)} {testUnit}
                                                            </td>
                                                            <td className="p-6 text-center font-mono font-bold text-blue-600 bg-blue-500/5 transition-colors">
                                                                {Number(meanVal).toFixed(1)} {testUnit}
                                                            </td>
                                                        </>
                                                    );
                                                })()
                                            ) : (
                                                <>
                                                    <td className="p-6 text-center">
                                                        <div className="inline-flex flex-col gap-1">
                                                            <span className="text-[10px] font-black uppercase text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-full">{test.body_region || '-'}</span>
                                                            <span className="text-[9px] font-bold text-slate-400 border border-slate-200 px-2 py-0.5 rounded-full">{test.test_type || '-'}</span>
                                                        </div>
                                                    </td>
                                                    <td className="p-6 text-center font-mono font-bold text-blue-600 bg-blue-500/5">
                                                        <span className="text-blue-600">{Number(test.left_value || 0).toFixed(1)}</span>
                                                        <span className="mx-1 text-slate-300">/</span>
                                                        <span className="text-orange-600">{Number(test.right_value || 0).toFixed(1)}</span>
                                                        <span className="ml-1 text-[10px] text-muted-foreground">{testUnit}</span>
                                                    </td>
                                                    <td className="p-6 text-center font-mono font-bold bg-slate-500/5">
                                                        <span className="text-blue-400">{Number(test.left_avg || 0).toFixed(1)}</span>
                                                        <span className="mx-1 text-slate-300">/</span>
                                                        <span className="text-orange-400">{Number(test.right_avg || 0).toFixed(1)}</span>
                                                        <span className="ml-1 text-[10px] text-muted-foreground">{testUnit}</span>
                                                    </td>
                                                    <td className="p-6 text-center">
                                                        <div className={`inline-block px-3 py-1 rounded-full font-mono text-xs font-black ${Math.abs(test.imbalance_pct) > 15 ? 'bg-red-500/10 text-red-600' : 'bg-emerald-500/10 text-emerald-600'
                                                            }`}>
                                                            {test.imbalance_pct}%
                                                        </div>
                                                    </td>
                                                </>
                                            )}
                                            <td className="p-6 text-center">
                                                <div className="flex items-center justify-center gap-2">
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tight ${isDynamo ? 'bg-indigo-600 text-white' : 'bg-muted text-foreground'}`}>
                                                        {test.device}
                                                    </span>
                                                    <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* MODAL FICHA DETALLE */}
                {selectedTest && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[100] p-4 md:p-10" onClick={() => setSelectedTest(null)}>
                        <div
                            className="bg-white dark:bg-slate-950 rounded-[3rem] shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden border border-white/10 flex flex-col animate-in fade-in zoom-in duration-300"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="p-8 border-b border-border bg-slate-50 dark:bg-slate-900 flex justify-between items-center">
                                <div>
                                    <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                                        <Activity className="text-indigo-600" />
                                        {t('vald.vald_record')} - {selectedTest.device}
                                    </h2>
                                    <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mt-1">
                                        {new Date(selectedTest.test_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setSelectedTest(null)}
                                    className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 transition-all"
                                >
                                    <ArrowLeft className="rotate-180" />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-10 space-y-8">
                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2rem] border border-border">
                                    <h3 className="text-xs font-black uppercase text-indigo-600 mb-6 flex items-center gap-2 tracking-widest">
                                        {t('vald.detailed_results')} - {selectedTest.movement}
                                    </h3>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                                        {selectedTest.raw_metrics ? (
                                            Object.entries(selectedTest.raw_metrics).map(([key, value]) => (
                                                <div key={key} className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-border/50 shadow-sm flex flex-col justify-center">
                                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-2 truncate">{key}</p>
                                                    <p className="text-2xl font-black text-indigo-900 dark:text-indigo-100 leading-none">
                                                        {typeof value === 'number' ? Number(value).toFixed(2) : String(value)}
                                                        {key.includes('(N)') ? ' N' : key.includes('(º)') ? ' º' : key.includes('(%)') ? '%' : ''}
                                                    </p>
                                                </div>
                                            ))
                                        ) : (
                                            Object.entries(selectedTest).map(([key, value]) => {
                                                if (['id', 'player_id', 'test_date', 'test_time', 'raw_metrics', 'is_aggregated'].includes(key)) return null;
                                                if (value === null || value === undefined) return null;
                                                return (
                                                    <div key={key} className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-border/50 shadow-sm">
                                                        <p className="text-[10px] font-black text-slate-400 uppercase mb-2 truncate">{key.replace(/_/g, ' ')}</p>
                                                        <p className="text-xl font-black">{typeof value === 'number' ? value.toFixed(2) : String(value)}</p>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="p-8 border-t border-border bg-slate-50 dark:bg-slate-950 flex justify-end">
                                <button
                                    onClick={() => setSelectedTest(null)}
                                    className="px-8 py-3 bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-2xl font-black uppercase tracking-widest text-sm hover:scale-105 transition-all"
                                >
                                    {t('vald.close_record')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        )
    }

    return (
        <div className="space-y-10 animate-fade-in pb-20">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <div className="p-5 bg-gradient-to-tr from-indigo-600 to-indigo-400 rounded-[2rem] text-white shadow-2xl rotate-3">
                        <Shield size={40} />
                    </div>
                    <div>
                        <h1 className="text-5xl font-black text-foreground tracking-tighter">VALD HUB</h1>
                        <p className="text-muted-foreground font-semibold text-lg">{t('vald.hub_title')}</p>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    {can('assessments', 'create') && (
                        <>
                            <VALDImport organizationId={organizationId} onImportSuccess={() => router.refresh()} />
                            <SyncButton
                                organizationId={organizationId}
                                onSuccess={() => router.refresh()}
                            />
                        </>
                    )}
                    <Link
                        href="/assessments"
                        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-bold group bg-card px-6 py-3 rounded-2xl border border-border shadow-sm hover:shadow-md"
                    >
                        <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
                        {t('vald.back_to_assessments')}
                    </Link>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {movements.map(move => {
                    const tests = groupedTests[move]
                    const lastTest = tests[0]
                    const avgImbalance = tests.reduce((acc, t) => acc + Math.abs(Number(t.imbalance_pct) || 0), 0) / tests.length

                    // Determine card color based on device type
                    let cardColorClass = '';
                    const deviceUpper = (lastTest.device || '').toUpperCase();
                    if (deviceUpper === 'FORCEFRAME') cardColorClass = 'bg-gradient-to-br from-blue-600 to-indigo-800 shadow-blue-500/20';
                    else if (deviceUpper === 'FORCEDECKS') cardColorClass = 'bg-gradient-to-br from-orange-500 to-red-600 shadow-orange-500/20';
                    else if (deviceUpper === 'DYNAMO') cardColorClass = 'bg-slate-50 border-2 border-slate-200 shadow-xl';

                    return (
                        <button
                            key={move}
                            onClick={() => setSelectedMovement(move)}
                            className={`group text-left card p-8 rounded-[3rem] border-2 border-transparent hover:border-indigo-500/50 shadow-xl hover:shadow-indigo-500/10 transition-all duration-300 relative overflow-hidden ${cardColorClass}`}
                        >
                            <div className={`absolute top-0 right-0 p-8 transform translate-x-4 -translate-y-4 opacity-10 group-hover:opacity-20 transition-opacity ${lastTest.device === 'Dynamo' ? 'text-slate-200' : 'text-white'}`}>
                                <Activity size={100} />
                            </div>

                            <p className={`text-[10px] font-black uppercase tracking-[0.2em] mb-3 ${lastTest.device === 'Dynamo' ? 'text-indigo-500' : 'text-white/80'}`}>
                                {lastTest.device}
                            </p>
                            <h3 className={`text-xl font-black mb-4 line-clamp-2 leading-tight ${lastTest.device === 'Dynamo' ? 'text-foreground' : 'text-white'}`}>
                                {move}
                            </h3>

                            <div className="flex items-center gap-4 mt-6">
                                <div className={`p-3 rounded-2xl transition-colors ${lastTest.device === 'Dynamo' ? 'bg-muted group-hover:bg-indigo-50' : 'bg-white/10'}`}>
                                    <List size={20} className={lastTest.device === 'Dynamo' ? 'text-muted-foreground group-hover:text-indigo-600' : 'text-white'} />
                                </div>
                                <div className={lastTest.device === 'Dynamo' ? '' : 'text-white'}>
                                    <p className="text-sm font-black">{tests.length} </p>
                                    <p className={`text-[10px] font-bold uppercase ${lastTest.device === 'Dynamo' ? 'text-muted-foreground' : 'text-white/60'}`}>{t('vald.records')}</p>
                                </div>
                                <div className={`ml-auto flex items-center gap-1 text-xs font-black group-hover:translate-x-1 transition-transform ${lastTest.device === 'Dynamo' ? 'text-indigo-600' : 'text-white'}`}>
                                    {t('vald.view')} <ChevronRight size={14} />
                                </div>
                            </div>

                            <div className={`mt-6 pt-6 border-t ${lastTest.device === 'Dynamo' ? 'border-border/50' : 'border-white/10'}`}>
                                <div className="flex justify-between items-center">
                                    <p className={`text-[10px] font-black uppercase ${lastTest.device === 'Dynamo' ? 'text-muted-foreground' : 'text-white/60'}`}>{t('vald.avg_asymmetry')}</p>
                                    <span className={`text-sm font-black ${avgImbalance > 15 ? (lastTest.device === 'Dynamo' ? 'text-red-500' : 'text-rose-200') : (lastTest.device === 'Dynamo' ? 'text-emerald-500' : 'text-white')}`}>
                                        {avgImbalance.toFixed(2)}%
                                    </span>
                                </div>
                            </div>
                        </button>
                    )
                })}

                {movements.length === 0 && (
                    <div className="col-span-full py-20 text-center bg-card rounded-[3rem] border-2 border-dashed border-border">
                        <Activity className="w-16 h-16 text-muted mx-auto mb-4" />
                        <h3 className="text-xl font-black text-foreground">{t('vald.no_sync_data')}</h3>
                        <p className="text-muted-foreground mt-2">{t('vald.config_desc')}</p>
                        {can('settings', 'read') && (
                            <Link href="/settings/integrations" className="inline-block mt-8 bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black text-sm">
                                {t('vald.config_btn')}
                            </Link>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}
