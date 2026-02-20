'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { Activity, TrendingUp, Zap, Target, Users, Plus, Heart, Gauge, X, Trash2, Edit2 } from 'lucide-react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell } from 'recharts'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePermissions } from '@/hooks/usePermissions'

interface Player {
    id: string
    name: string
    number: number
    photo_url: string | null
}

interface AssessmentsTeamDashboardProps {
    players: Player[]
    fieldTests: any[]
    strengthTests: any[]
    jumpTests: any[]
    bodyComposition: any[]
    valdTests: any[]
    performanceResults: any[]
    mobilityTests: any[]
    genericAssessments?: any[]
    isValdConfigured?: boolean
}

import { useRouter } from 'next/navigation'

export default function AssessmentsTeamDashboard({
    players,
    fieldTests,
    strengthTests,
    jumpTests,
    bodyComposition,
    valdTests,
    performanceResults,
    mobilityTests,
    genericAssessments = [],
    isValdConfigured = false
}: AssessmentsTeamDashboardProps) {
    const { t } = useI18n()
    const { can } = usePermissions()
    const router = useRouter()
    const [modalData, setModalData] = useState<{ type: string, title: string, data: any[] } | null>(null)
    const supabase = createClient()

    const handleDelete = async (id: string, table: string) => {
        if (!confirm(t('common.confirm_delete'))) return

        try {
            const { error } = await supabase.from(table).delete().eq('id', id)
            if (error) throw error

            // Optimistic update or reload
            router.refresh()
            // Close modal or update locally if data was removed from modalData - for now refresh is simpler but might close modal if state resets
            setModalData(prev => prev ? { ...prev, data: prev.data.filter(d => d.id !== id) } : null)
        } catch (err) {
            console.error(err)
            alert('Ocurrió un error')
        }
    }

    const TestListModal = () => {
        if (!modalData) return null

        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                <div className="bg-card w-full max-w-4xl max-h-[80vh] rounded-[2rem] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
                    <div className="p-6 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
                        <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
                            {modalData.title}
                            <span className="bg-primary/10 text-primary px-3 py-1 rounded-lg text-xs">{modalData.data.length}</span>
                        </h2>
                        <button onClick={() => setModalData(null)} className="p-2 hover:bg-muted rounded-full transition-colors">
                            <X className="w-6 h-6" />
                        </button>
                    </div>

                    <div className="overflow-y-auto p-6 custom-scrollbar">
                        <div className="grid gap-4">
                            {modalData.data.length === 0 ? (
                                <p className="text-center text-muted-foreground py-10">No hay registros.</p>
                            ) : (
                                modalData.data.map((item: any) => {
                                    const player = players.find(p => p.id === item.player_id)
                                    const date = new Date(item.date || item.assessment_date || item.created_at).toLocaleDateString('es-ES')

                                    // Identify table based on type
                                    let tableName = ''
                                    if (modalData.type === 'field') tableName = 'field_tests'
                                    if (modalData.type === 'strength') tableName = item.category === 'max_strength' ? 'strength_assessments' : 'performance_test_results'
                                    if (modalData.type === 'jump') tableName = 'jump_tests'
                                    if (modalData.type === 'body') tableName = 'body_composition'
                                    if (modalData.type === 'mobility') tableName = 'mobility_assessments'

                                    const itemDate = item.date || item.assessment_date || item.test_date || item.created_at
                                    const dateValue = itemDate ? (typeof itemDate === 'string' ? itemDate.split('T')[0] : new Date(itemDate).toISOString().split('T')[0]) : ''

                                    return (
                                        <div key={item.id} className="flex items-center justify-between p-4 rounded-2xl bg-muted/30 hover:bg-muted/50 border border-transparent hover:border-border transition-all group">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-full bg-background border overflow-hidden flex-shrink-0">
                                                    {player?.photo_url ? <img src={player.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center font-bold text-xs">{player?.name[0]}</div>}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-sm">{player?.name || 'Desconocido'}</p>
                                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                        <span>{date}</span>
                                                        <span className="w-1 h-1 rounded-full bg-border" />
                                                        <span>
                                                            {/* Display key metric summary based on type */}
                                                            {modalData.type === 'field' && (item.test_type || (item.sprint_10m ? 'Sprint' : 'Field Test'))}
                                                            {modalData.type === 'strength' && (item.test_type_name || item.movement || 'Strength')}
                                                            {modalData.type === 'jump' && (item.test_type || 'Jump')}
                                                            {modalData.type === 'body' && `Peso: ${item.weight || '-'}kg`}
                                                            {modalData.type === 'mobility' && (item.test_name || 'Mobility')}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1">
                                                {can('assessments', 'update') && (
                                                    <button
                                                        onClick={() => router.push(`/assessments/new?player=${item.player_id}&type=${modalData.type}&date=${dateValue}`)}
                                                        className="opacity-0 group-hover:opacity-100 p-2 text-primary hover:bg-primary/10 rounded-xl transition-all"
                                                        title="Editar"
                                                    >
                                                        <Edit2 size={18} />
                                                    </button>
                                                )}
                                                {can('assessments', 'delete') && (
                                                    <button
                                                        onClick={() => handleDelete(item.id, tableName)}
                                                        className="opacity-0 group-hover:opacity-100 p-2 text-rose-500 hover:bg-rose-500/10 rounded-xl transition-all"
                                                        title="Eliminar"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    )
                                })
                            )}
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    // Calcular medias del equipo para pruebas de campo (Combinando manuales)
    const field10 = [...fieldTests.filter(t => t.sprint_10m).map(t => Number(t.sprint_10m)), ...genericAssessments.filter(t => t.field_10m).map(t => Number(t.field_10m))]
    const field20 = fieldTests.filter(t => t.sprint_20m).map(t => Number(t.sprint_20m))
    const field30 = [...fieldTests.filter(t => t.sprint_30m).map(t => Number(t.sprint_30m)), ...genericAssessments.filter(t => t.field_30m).map(t => Number(t.field_30m))]

    const fieldTestsAvg = {
        sprint10m: field10.length > 0 ? field10.reduce((acc, v) => acc + v, 0) / field10.length : 0,
        sprint20m: field20.length > 0 ? field20.reduce((acc, v) => acc + v, 0) / field20.length : 0,
        sprint30m: field30.length > 0 ? field30.reduce((acc, v) => acc + v, 0) / field30.length : 0,
    }

    // Calcular medias del equipo para fuerza
    const sSquat = [...strengthTests.filter(t => t.squat_1rm).map(t => Number(t.squat_1rm)), ...genericAssessments.filter(t => t.fgen_rm_sq).map(t => Number(t.fgen_rm_sq))]
    const sBench = [...strengthTests.filter(t => t.bench_press_1rm).map(t => Number(t.bench_press_1rm)), ...genericAssessments.filter(t => t.fgen_rm_bp).map(t => Number(t.fgen_rm_bp))]
    const sDead = [...strengthTests.filter(t => t.deadlift_1rm).map(t => Number(t.deadlift_1rm)), ...genericAssessments.filter(t => t.fgen_rm_pd).map(t => Number(t.fgen_rm_pd))]

    const strengthAvg = {
        squat: sSquat.length > 0 ? sSquat.reduce((acc, v) => acc + v, 0) / sSquat.length : 0,
        bench: sBench.length > 0 ? sBench.reduce((acc, v) => acc + v, 0) / sBench.length : 0,
        deadlift: sDead.length > 0 ? sDead.reduce((acc, v) => acc + v, 0) / sDead.length : 0,
    }

    // Calcular medias del equipo para saltos
    const jCMJ = [...jumpTests.filter(t => t.cmj_height).map(t => Number(t.cmj_height)), ...genericAssessments.filter(t => t.cmj_height).map(t => Number(t.cmj_height))]
    const jSJ = jumpTests.filter(t => t.sj_height).map(t => Number(t.sj_height))
    const jDJ = jumpTests.filter(t => t.dj_height).map(t => Number(t.dj_height))

    const jumpAvg = {
        cmj: jCMJ.length > 0 ? jCMJ.reduce((acc, v) => acc + v, 0) / jCMJ.length : 0,
        sj: jSJ.length > 0 ? jSJ.reduce((acc, v) => acc + v, 0) / jSJ.length : 0,
        dj: jDJ.length > 0 ? jDJ.reduce((acc, v) => acc + v, 0) / jDJ.length : 0,
    }

    // Datos para gráfica de velocidad
    const speedChartData = [
        { name: '10m', value: fieldTestsAvg.sprint10m },
        { name: '20m', value: fieldTestsAvg.sprint20m },
        { name: '30m', value: fieldTestsAvg.sprint30m },
    ]

    // Datos para gráfica de fuerza
    const strengthChartData = [
        { name: 'Squat', value: strengthAvg.squat },
        { name: 'Bench', value: strengthAvg.bench },
        { name: 'Deadlift', value: strengthAvg.deadlift },
    ]

    // Datos para gráfica de saltos
    const jumpChartData = [
        { name: 'CMJ', value: jumpAvg.cmj },
        { name: 'SJ', value: jumpAvg.sj },
        { name: 'DJ', value: jumpAvg.dj },
    ]

    // Datos VALD: Top 5 jugadores con mayor asimetría en la última prueba
    const valdAsymmetryData = valdTests
        .filter(t => t.imbalance_pct)
        .sort((a, b) => Math.abs(b.imbalance_pct) - Math.abs(a.imbalance_pct))
        .slice(0, 8)
        .map(t => {
            const player = players.find(p => p.id === t.player_id)
            return {
                name: player ? player.name.split(' ')[0] : '???',
                asymmetry: Math.abs(Number(t.imbalance_pct) || 0),
                test: t.movement || t.test_type
            }
        })

    return (
        <div className="space-y-6 pb-12 animate-fade-in relative">
            <TestListModal />

            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-black text-foreground tracking-tight">{t('assessments.title')}</h1>
                    <p className="text-muted-foreground mt-1">{t('assessments.subtitle')}</p>
                </div>
                {can('assessments', 'create') && (
                    <Link
                        href="/assessments/new"
                        className="flex items-center gap-2 bg-primary hover:bg-primary text-white px-6 py-3 rounded-xl transition-all shadow-lg hover:shadow-xl hover:scale-105 font-semibold border border-primary/50/30"
                    >
                        <Plus className="w-5 h-5" />
                        {t('assessments.new_btn')}
                    </Link>
                )}
            </div>

            {/* Barra de Jugadores */}
            <div className="card bg-card p-6 rounded-3xl shadow-lg border border-border">
                <h2 className="text-lg font-black text-foreground uppercase tracking-tight mb-4 flex items-center gap-2">
                    <Users className="w-5 h-5 text-primary" />
                    {t('assessments.players_title')}
                </h2>
                <div className="flex overflow-x-auto pb-4 gap-4 no-scrollbar snap-x snap-mandatory">
                    {players.map(player => (
                        <Link
                            key={player.id}
                            href={`/assessments/player/${player.id}`}
                            className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-muted transition-all group min-w-[100px] shrink-0 snap-start"
                        >
                            <div className="w-14 h-14 rounded-full bg-muted overflow-hidden relative ring-2 ring-border group-hover:ring-primary transition-all">
                                {player.photo_url ? (
                                    <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                                ) : (
                                    <div className="flex items-center justify-center h-full text-lg font-bold text-muted-foreground">
                                        {player.name.charAt(0)}
                                    </div>
                                )}
                            </div>
                            <div className="text-center">
                                <p className="text-[10px] font-black text-foreground group-hover:text-primary transition-colors">
                                    #{player.number}
                                </p>
                                <p className="text-[10px] text-muted-foreground line-clamp-1 w-20">{player.name}</p>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>

            {/* Tarjetas de Resumen */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-6">
                <button
                    onClick={() => setModalData({ type: 'field', title: t('assessments.field_tests'), data: fieldTests })}
                    className="card bg-gradient-to-br from-primary to-primary text-white p-6 rounded-2xl shadow-lg border border-white/10 text-left hover:scale-[1.02] transition-transform"
                >
                    <div className="flex items-center justify-between mb-4">
                        <Activity className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{fieldTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.field_tests')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </button>

                <button
                    onClick={() => setModalData({ type: 'strength', title: t('assessments.strength_tests'), data: [...strengthTests, ...performanceResults] })}
                    className="card bg-gradient-to-br from-purple-600 to-purple-700 text-white p-6 rounded-2xl shadow-lg border border-white/10 text-left hover:scale-[1.02] transition-transform"
                >
                    <div className="flex items-center justify-between mb-4">
                        <Target className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{strengthTests.length + performanceResults.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.strength_tests')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </button>

                <button
                    onClick={() => setModalData({ type: 'jump', title: t('assessments.jump_tests'), data: jumpTests })}
                    className="card bg-gradient-to-br from-emerald-600 to-emerald-700 text-white p-6 rounded-2xl shadow-lg border border-white/10 text-left hover:scale-[1.02] transition-transform"
                >
                    <div className="flex items-center justify-between mb-4">
                        <Zap className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{jumpTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.jump_tests')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </button>

                <button
                    onClick={() => setModalData({ type: 'body', title: t('assessments.body_comp'), data: bodyComposition })}
                    className="card bg-gradient-to-br from-orange-600 to-orange-700 text-white p-6 rounded-2xl shadow-lg border border-white/10 text-left hover:scale-[1.02] transition-transform"
                >
                    <div className="flex items-center justify-between mb-4">
                        <TrendingUp className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{bodyComposition.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.body_comp')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </button>

                <button
                    onClick={() => setModalData({ type: 'mobility', title: t('assessments.mobility_title'), data: mobilityTests })}
                    className="card bg-gradient-to-br from-pink-600 to-pink-700 text-white p-6 rounded-2xl shadow-lg border border-white/10 text-left hover:scale-[1.02] transition-transform"
                >
                    <div className="flex items-center justify-between mb-4">
                        <Heart className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{mobilityTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.mobility_title')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </button>

                <Link
                    href={isValdConfigured ? "/assessments/vald" : "/settings/integrations"}
                    className={`card p-6 rounded-2xl shadow-lg border border-white/10 transition-all hover:scale-[1.03] ${isValdConfigured
                        ? 'bg-gradient-to-br from-indigo-600 via-indigo-700 to-blue-800 text-white ring-4 ring-indigo-500/20'
                        : 'bg-card text-foreground border-border'
                        }`}
                >
                    <div className="flex items-center justify-between mb-4">
                        <Gauge className={`w-8 h-8 ${isValdConfigured ? 'opacity-100' : 'text-indigo-500'}`} />
                        <span className="text-3xl font-black">{valdTests.length}</span>
                    </div>
                    <p className={`text-sm font-bold ${isValdConfigured ? 'opacity-100' : 'text-foreground'}`}>
                        {isValdConfigured ? 'VALD Performance Hub' : 'Configurar VALD'}
                    </p>
                    <p className={`text-xs mt-1 ${isValdConfigured ? 'opacity-70' : 'text-muted-foreground'}`}>
                        {isValdConfigured ? 'Analizar métricas por prueba' : 'Conecta ForceFrame o DynaMo'}
                    </p>
                    {isValdConfigured && (
                        <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between text-[10px] uppercase font-black tracking-widest">
                            <span>Ver todas las pruebas</span>
                            <Plus size={12} />
                        </div>
                    )}
                </Link>
            </div>

            {/* Gráficas del Equipo */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Gráfica de Velocidad */}
                <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                    <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                        <Activity className="w-4 h-4 text-primary/50" />
                        {t('assessments.chart_speed')}
                    </h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={speedChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis
                                    dataKey="name"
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
                                    formatter={(val: any) => [`${Number(val).toFixed(2)}s`, t('assessments.charts.time')]}
                                />
                                <Bar dataKey="value" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Gráfica de Fuerza */}
                <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                    <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                        <Target className="w-4 h-4 text-purple-500" />
                        {t('assessments.chart_strength')}
                    </h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={strengthChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis
                                    dataKey="name"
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
                                    formatter={(val: any) => [`${Number(val).toFixed(2)}kg`, t('assessments.charts.load')]}
                                />
                                <Bar dataKey="value" fill="#9333ea" radius={[8, 8, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Gráfica de Saltos */}
                <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                    <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                        <Zap className="w-4 h-4 text-emerald-500" />
                        {t('assessments.chart_jump')}
                    </h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={jumpChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis
                                    dataKey="name"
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
                                    formatter={(val: any) => [`${Number(val).toFixed(2)}cm`, t('assessments.charts.height')]}
                                />
                                <Bar dataKey="value" fill="#10b981" radius={[8, 8, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Nueva Gráfica: Asimetría Crítica VALD */}
                <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border lg:col-span-3">
                    <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                        <Activity className="w-4 h-4 text-indigo-500" />
                        {t('assessments.charts.critical_asymmetries')}
                    </h3>
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={valdAsymmetryData} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="hsl(var(--border))" />
                                <XAxis type="number" hide />
                                <YAxis
                                    dataKey="name"
                                    type="category"
                                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 'bold' }}
                                    width={100}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    formatter={(val: any) => [`${Number(val).toFixed(2)}%`, 'Asimetría']}
                                    contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }}
                                    itemStyle={{ color: '#0f172a' }}
                                    labelStyle={{ color: '#0f172a', fontWeight: 'bold' }}
                                />
                                <Bar
                                    dataKey="asymmetry"
                                    radius={[0, 8, 8, 0]}
                                    fill="#6366f1"
                                >
                                    {valdAsymmetryData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.asymmetry > 15 ? '#ef4444' : entry.asymmetry > 10 ? '#f59e0b' : '#6366f1'} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    )
}
