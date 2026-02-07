'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Activity, TrendingUp, Zap, Target, Users, Plus, Heart, Gauge } from 'lucide-react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell } from 'recharts'
import { useI18n } from '@/lib/i18n/I18nContext'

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
}

export default function AssessmentsTeamDashboard({
    players,
    fieldTests,
    strengthTests,
    jumpTests,
    bodyComposition,
    valdTests,
    performanceResults,
    mobilityTests
}: AssessmentsTeamDashboardProps) {
    const { t } = useI18n()
    const [selectedView, setSelectedView] = useState<'overview' | 'field' | 'strength' | 'jump' | 'body' | 'vald'>('overview')

    // Calcular medias del equipo para pruebas de campo
    const field10 = fieldTests.filter(t => t.sprint_10m)
    const field20 = fieldTests.filter(t => t.sprint_20m)
    const field30 = fieldTests.filter(t => t.sprint_30m)

    const fieldTestsAvg = {
        sprint10m: field10.length > 0 ? field10.reduce((acc, t) => acc + (Number(t.sprint_10m) || 0), 0) / field10.length : 0,
        sprint20m: field20.length > 0 ? field20.reduce((acc, t) => acc + (Number(t.sprint_20m) || 0), 0) / field20.length : 0,
        sprint30m: field30.length > 0 ? field30.reduce((acc, t) => acc + (Number(t.sprint_30m) || 0), 0) / field30.length : 0,
    }

    // Calcular medias del equipo para fuerza
    const sSquat = strengthTests.filter(t => t.squat_1rm)
    const sBench = strengthTests.filter(t => t.bench_press_1rm)
    const sDead = strengthTests.filter(t => t.deadlift_1rm)

    const strengthAvg = {
        squat: sSquat.length > 0 ? sSquat.reduce((acc, t) => acc + (Number(t.squat_1rm) || 0), 0) / sSquat.length : 0,
        bench: sBench.length > 0 ? sBench.reduce((acc, t) => acc + (Number(t.bench_press_1rm) || 0), 0) / sBench.length : 0,
        deadlift: sDead.length > 0 ? sDead.reduce((acc, t) => acc + (Number(t.deadlift_1rm) || 0), 0) / sDead.length : 0,
    }

    // Calcular medias del equipo para saltos
    const jCMJ = jumpTests.filter(t => t.cmj_height)
    const jSJ = jumpTests.filter(t => t.sj_height)
    const jDJ = jumpTests.filter(t => t.dj_height)

    const jumpAvg = {
        cmj: jCMJ.length > 0 ? jCMJ.reduce((acc, t) => acc + (Number(t.cmj_height) || 0), 0) / jCMJ.length : 0,
        sj: jSJ.length > 0 ? jSJ.reduce((acc, t) => acc + (Number(t.sj_height) || 0), 0) / jSJ.length : 0,
        dj: jDJ.length > 0 ? jDJ.reduce((acc, t) => acc + (Number(t.dj_height) || 0), 0) / jDJ.length : 0,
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
        <div className="space-y-6 pb-12 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-black text-foreground tracking-tight">{t('assessments.title')}</h1>
                    <p className="text-muted-foreground mt-1">{t('assessments.subtitle')}</p>
                </div>
                <Link
                    href="/assessments/new"
                    className="flex items-center gap-2 bg-primary hover:bg-primary text-white px-6 py-3 rounded-xl transition-all shadow-lg hover:shadow-xl hover:scale-105 font-semibold border border-primary/50/30"
                >
                    <Plus className="w-5 h-5" />
                    {t('assessments.new_btn')}
                </Link>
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
                <div className="card bg-gradient-to-br from-primary to-primary text-white p-6 rounded-2xl shadow-lg border border-white/10">
                    <div className="flex items-center justify-between mb-4">
                        <Activity className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{fieldTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.field_tests')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </div>

                <div className="card bg-gradient-to-br from-purple-600 to-purple-700 text-white p-6 rounded-2xl shadow-lg border border-white/10">
                    <div className="flex items-center justify-between mb-4">
                        <Target className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{strengthTests.length + performanceResults.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.strength_tests')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </div>

                <div className="card bg-gradient-to-br from-emerald-600 to-emerald-700 text-white p-6 rounded-2xl shadow-lg border border-white/10">
                    <div className="flex items-center justify-between mb-4">
                        <Zap className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{jumpTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.jump_tests')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </div>

                <div className="card bg-gradient-to-br from-orange-600 to-orange-700 text-white p-6 rounded-2xl shadow-lg border border-white/10">
                    <div className="flex items-center justify-between mb-4">
                        <TrendingUp className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{bodyComposition.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.body_comp')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </div>

                <div className="card bg-gradient-to-br from-pink-600 to-pink-700 text-white p-6 rounded-2xl shadow-lg border border-white/10">
                    <div className="flex items-center justify-between mb-4">
                        <Heart className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{mobilityTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.mobility_title')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </div>

                <div className="card bg-gradient-to-br from-indigo-600 to-indigo-700 text-white p-6 rounded-2xl shadow-lg border border-white/10">
                    <div className="flex items-center justify-between mb-4">
                        <Gauge className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{valdTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">VALD Performance</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.charts.linked_tests_month')}</p>
                </div>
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
