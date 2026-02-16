'use client'

import { useState, useMemo } from 'react'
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
    imbalance_pct: number
    raw_metrics: any
}

interface VALDHubProps {
    valdTests: VALDTest[]
    players: Player[]
    organizationId: string
}

export default function VALDHub({ valdTests, players, organizationId }: VALDHubProps) {
    const [selectedMetric, setSelectedMetric] = useState<'max' | 'avg' | 'rfd' | 'impulse'>('max')

    const VALD_METRICS = [
        { id: 'max', label: 'Pico / Max', key_l: 'left_value', key_r: 'right_value', team_key_l: 'left', team_key_r: 'right' },
        { id: 'avg', label: 'Media', key_l: 'left_avg', key_r: 'right_avg', team_key_l: 'avg_left', team_key_r: 'avg_right' },
        { id: 'rfd', label: 'RFD', key_l: 'left_rfd', key_r: 'right_rfd', team_key_l: 'avg_rfd_l', team_key_r: 'avg_rfd_r' },
        { id: 'impulse', label: 'Impulso', key_l: 'left_impulse', key_r: 'right_impulse', team_key_l: 'avg_imp_l', team_key_r: 'avg_imp_r' },
    ]

    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
    const [selectedMovement, setSelectedMovement] = useState<string | null>(null)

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

        const metricKeyL = VALD_METRICS.find(m => m.id === selectedMetric)?.key_l || 'left_value'
        const metricKeyR = VALD_METRICS.find(m => m.id === selectedMetric)?.key_r || 'right_value'

        // Evolución media del equipo
        const evolution = Array.from(new Set(tests.map(t => t.test_date)))
            .sort()
            .map(date => {
                const dayTests = tests.filter(t => t.test_date === date)

                // Usamos el máximo para cada pierna en ese día. 
                // Esto soluciona que tests separados (Izquierda y Derecha) se promedien y salgan a la mitad.
                const maxLeft = dayTests.reduce((max, t) => Math.max(max, Number((t as any)[metricKeyL]) || 0), 0)
                const maxRight = dayTests.reduce((max, t) => Math.max(max, Number((t as any)[metricKeyR]) || 0), 0)
                const maxImbalance = dayTests.reduce((max, t) => Math.max(max, Math.abs(Number(t.imbalance_pct) || 0)), 0)

                return {
                    date,
                    left: Number(maxLeft.toFixed(1)),
                    right: Number(maxRight.toFixed(1)),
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

        // Jump tests are always cm for the 'max' metric (height)
        if (selectedMetric === 'max' && (type === 'JUMP' || ['CMJ', 'SJ', 'ABALAKOV', 'ABCMJ', 'SLDJ', 'DJ', 'DROP'].some(m => movement.includes(m)))) {
            return 'cm'
        }

        // ROM or Mobility tests are always degrees for the 'max' metric
        if (selectedMetric === 'max' && (type === 'ROM' || (device === 'DYNAMO' && movement.includes('ROM')))) {
            return '°'
        }

        if (selectedMetric === 'rfd') return 'N/s'
        if (selectedMetric === 'impulse') return 'N·s'

        return 'N'
    }

    const getMetricLabel = (test?: any) => {
        if (selectedMetric !== 'max') return VALD_METRICS.find(m => m.id === selectedMetric)?.label || ''
        if (!test) return 'Pico / Max'
        const type = (test.test_type || '').toUpperCase()
        const move = (test.movement || '').toUpperCase()
        if (type === 'JUMP' || ['CMJ', 'SJ', 'ABALAKOV', 'ABCMJ', 'SLDJ', 'DJ', 'DROP'].some(m => move.includes(m))) return 'Altura Salto'
        if (type === 'ROM' || move.includes('ROM')) return 'Movilidad'
        return 'Pico / Máximo'
    }

    if (selectedMovement && movementDetails) {
        const isJump = ['JUMP', 'CMJ', 'SJ', 'ABALAKOV', 'ABCMJ', 'SLDJ', 'DJ', 'DROP'].some(m => selectedMovement.toUpperCase().includes(m))
        const lastEvolution = movementDetails.evolution[movementDetails.evolution.length - 1] || { left: 0, right: 0, imbalance: 0 }
        const unit = getUnit(movementDetails.tests[0])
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
                        Volver al Hub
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
                            Análisis detallado de evolución y asimetrías
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Gráfica de Evolución */}
                    <div className="lg:col-span-2 card bg-card p-8 rounded-[2.5rem] border border-border shadow-xl min-h-[400px]">
                        <h3 className="text-lg font-black mb-8 flex items-center gap-2">
                            <TrendingUp className="text-indigo-600" />
                            Evolución Media del Equipo ({unit})
                        </h3>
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
                                            <Bar dataKey="right" fill="#f97316" radius={[10, 10, 0, 0]} name="Media Equipo" />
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
                                            <Line type="monotone" dataKey="left" stroke="#3b82f6" strokeWidth={4} dot={{ r: 6 }} name="Promedio Izq" />
                                            <Line type="monotone" dataKey="right" stroke="#f97316" strokeWidth={4} dot={{ r: 6 }} name="Promedio Der" />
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
                            <p className="text-[10px] font-black uppercase opacity-70 mb-1">Última Media Equipo</p>
                            <p className="text-4xl font-black">{lastEvolution.right} {unit}</p>
                            {!isJump && (
                                <div className="mt-4 flex items-center gap-2 text-xs font-bold bg-white/10 w-fit px-3 py-1 rounded-full">
                                    <Activity size={14} /> Pierna Derecha
                                </div>
                            )}
                        </div>

                        {isJump && (
                            <div className="card bg-white p-6 rounded-[2rem] shadow-xl border border-border/50">
                                <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">Total Saltos / Mes</p>
                                <p className="text-4xl font-black text-foreground">{monthlyTestsCount}</p>
                                <div className="mt-4 flex items-center gap-2 text-xs font-bold text-indigo-600 bg-indigo-50 w-fit px-3 py-1 rounded-full border border-indigo-100/50">
                                    <Zap size={14} className="fill-indigo-600" /> Rendimiento Grupal
                                </div>
                            </div>
                        )}
                        {!isJump && (
                            <div className="card bg-blue-600 text-white p-6 rounded-[2rem] shadow-lg shadow-blue-500/20">
                                <p className="text-[10px] font-black uppercase opacity-70 mb-1">Asimetría Media</p>
                                <p className="text-4xl font-black">{lastEvolution.imbalance}%</p>
                                <div className="mt-4 flex items-center gap-2 text-xs font-bold bg-white/10 w-fit px-3 py-1 rounded-full">
                                    <Shield size={14} /> Alerta {lastEvolution.imbalance > 15 ? 'Crítica' : 'Normal'}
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
                            Resultados Individuales
                        </h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-muted text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                <tr>
                                    <th className="p-6">Jugador</th>
                                    <th className="p-6">Fecha</th>
                                    {isJump ? (
                                        <th className="p-6 text-center">Altura</th>
                                    ) : (
                                        <>
                                            <th className="p-6 text-center">Izquierda</th>
                                            <th className="p-6 text-center">Derecha</th>
                                            <th className="p-6 text-center">Asimetría</th>
                                        </>
                                    )}
                                    <th className="p-6">Dispositivo</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                                {movementDetails.tests.map(test => {
                                    const player = players.find(p => p.id === test.player_id)
                                    const testUnit = getUnit(test)
                                    return (
                                        <tr key={test.id} className="hover:bg-muted/20 transition-colors">
                                            <td className="p-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center font-black text-indigo-600">
                                                        {player?.number || '?'}
                                                    </div>
                                                    <div>
                                                        <p className="font-black text-sm">{player?.name || 'Desconocido'}</p>
                                                        <p className="text-[10px] text-muted-foreground uppercase">{test.device}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-6 text-sm font-medium">
                                                {new Date(test.test_date).toLocaleDateString()}
                                            </td>
                                            {isJump ? (
                                                <td className="p-6 text-center font-mono font-bold text-orange-600 bg-orange-500/5">
                                                    {Number(test.right_value).toFixed(1)} {testUnit}
                                                </td>
                                            ) : (
                                                <>
                                                    <td className="p-6 text-center font-mono font-bold text-blue-600 bg-blue-500/5">
                                                        {Number((test as any)[metricKeyL]) === 0 && selectedMetric !== 'max' ? '-' : Number((test as any)[metricKeyL]).toFixed(1)} {testUnit}
                                                    </td>
                                                    <td className="p-6 text-center font-mono font-bold text-orange-600 bg-orange-500/5">
                                                        {Number((test as any)[metricKeyR]) === 0 && selectedMetric !== 'max' ? '-' : Number((test as any)[metricKeyR]).toFixed(1)} {testUnit}
                                                    </td>
                                                    <td className="p-6 text-center">
                                                        <div className={`inline-block px-3 py-1 rounded-full font-mono text-xs font-black ${Math.abs(test.imbalance_pct) > 15 ? 'bg-red-500/10 text-red-600' : 'bg-emerald-500/10 text-emerald-600'
                                                            }`}>
                                                            {test.imbalance_pct}%
                                                        </div>
                                                    </td>
                                                </>
                                            )}
                                            <td className="p-6">
                                                <span className="px-3 py-1 bg-muted rounded-full text-[10px] font-black uppercase tracking-tight">
                                                    {test.device}
                                                </span>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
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
                        <p className="text-muted-foreground font-semibold text-lg">Central de Inteligencia Bio-mecánica</p>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <SyncButton
                        organizationId={organizationId}
                        onSuccess={() => window.location.reload()}
                    />
                    <Link
                        href={`/players/${valdTests[0]?.player_id || ''}`}
                        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-bold group bg-card px-6 py-3 rounded-2xl border border-border shadow-sm hover:shadow-md"
                    >
                        <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
                        Perfil
                    </Link>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {movements.map(move => {
                    const tests = groupedTests[move]
                    const lastTest = tests[0]
                    const avgImbalance = tests.reduce((acc, t) => acc + Math.abs(Number(t.imbalance_pct) || 0), 0) / tests.length

                    return (
                        <button
                            key={move}
                            onClick={() => setSelectedMovement(move)}
                            className="group text-left card bg-card p-8 rounded-[3rem] border-2 border-transparent hover:border-indigo-500/50 shadow-xl hover:shadow-indigo-500/10 transition-all duration-300 relative overflow-hidden"
                        >
                            <div className="absolute top-0 right-0 p-8 transform translate-x-4 -translate-y-4 opacity-10 group-hover:opacity-20 transition-opacity">
                                <Activity size={100} />
                            </div>

                            <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em] mb-3">
                                {lastTest.device}
                            </p>
                            <h3 className="text-xl font-black text-foreground mb-4 line-clamp-2 leading-tight">
                                {move}
                            </h3>

                            <div className="flex items-center gap-4 mt-6">
                                <div className="p-3 bg-muted rounded-2xl group-hover:bg-indigo-50 transition-colors">
                                    <List size={20} className="text-muted-foreground group-hover:text-indigo-600" />
                                </div>
                                <div>
                                    <p className="text-sm font-black text-foreground">{tests.length} </p>
                                    <p className="text-[10px] text-muted-foreground font-bold uppercase">Registros</p>
                                </div>
                                <div className="ml-auto flex items-center gap-1 text-xs font-black text-indigo-600 group-hover:translate-x-1 transition-transform">
                                    VER <ChevronRight size={14} />
                                </div>
                            </div>

                            <div className="mt-6 pt-6 border-t border-border/50">
                                <div className="flex justify-between items-center">
                                    <p className="text-[10px] font-black text-muted-foreground uppercase">Asimetría Media</p>
                                    <span className={`text-sm font-black ${avgImbalance > 15 ? 'text-red-500' : 'text-emerald-500'}`}>
                                        {avgImbalance.toFixed(1)}%
                                    </span>
                                </div>
                            </div>
                        </button>
                    )
                })}

                {movements.length === 0 && (
                    <div className="col-span-full py-20 text-center bg-card rounded-[3rem] border-2 border-dashed border-border">
                        <Activity className="w-16 h-16 text-muted mx-auto mb-4" />
                        <h3 className="text-xl font-black text-foreground">No hay datos de VALD sincronizados</h3>
                        <p className="text-muted-foreground mt-2">Configura la API o importa tests mediante CSV para empezar.</p>
                        <Link href="/settings/integrations" className="inline-block mt-8 bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black text-sm">
                            Configurar Integración
                        </Link>
                    </div>
                )}
            </div>
        </div>
    )
}
