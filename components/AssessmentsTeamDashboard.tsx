'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Activity, TrendingUp, Zap, Target, Users, Plus } from 'lucide-react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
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
}

export default function AssessmentsTeamDashboard({
    players,
    fieldTests,
    strengthTests,
    jumpTests,
    bodyComposition
}: AssessmentsTeamDashboardProps) {
    const { t } = useI18n()
    const [selectedView, setSelectedView] = useState<'overview' | 'field' | 'strength' | 'jump' | 'body'>('overview')

    // Calcular medias del equipo para pruebas de campo
    const fieldTestsAvg = {
        sprint10m: fieldTests.length > 0 ? fieldTests.reduce((acc, t) => acc + (Number(t.sprint_10m) || 0), 0) / fieldTests.filter(t => t.sprint_10m).length : 0,
        sprint20m: fieldTests.length > 0 ? fieldTests.reduce((acc, t) => acc + (Number(t.sprint_20m) || 0), 0) / fieldTests.filter(t => t.sprint_20m).length : 0,
        sprint30m: fieldTests.length > 0 ? fieldTests.reduce((acc, t) => acc + (Number(t.sprint_30m) || 0), 0) / fieldTests.filter(t => t.sprint_30m).length : 0,
    }

    // Calcular medias del equipo para fuerza
    const strengthAvg = {
        squat: strengthTests.length > 0 ? strengthTests.reduce((acc, t) => acc + (Number(t.squat_1rm) || 0), 0) / strengthTests.filter(t => t.squat_1rm).length : 0,
        bench: strengthTests.length > 0 ? strengthTests.reduce((acc, t) => acc + (Number(t.bench_press_1rm) || 0), 0) / strengthTests.filter(t => t.bench_press_1rm).length : 0,
        deadlift: strengthTests.length > 0 ? strengthTests.reduce((acc, t) => acc + (Number(t.deadlift_1rm) || 0), 0) / strengthTests.filter(t => t.deadlift_1rm).length : 0,
    }

    // Calcular medias del equipo para saltos
    const jumpAvg = {
        cmj: jumpTests.length > 0 ? jumpTests.reduce((acc, t) => acc + (Number(t.cmj_height) || 0), 0) / jumpTests.filter(t => t.cmj_height).length : 0,
        sj: jumpTests.length > 0 ? jumpTests.reduce((acc, t) => acc + (Number(t.sj_height) || 0), 0) / jumpTests.filter(t => t.sj_height).length : 0,
        dj: jumpTests.length > 0 ? jumpTests.reduce((acc, t) => acc + (Number(t.dj_height) || 0), 0) / jumpTests.filter(t => t.dj_height).length : 0,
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
                    className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 rounded-xl transition-all shadow-lg hover:shadow-xl hover:scale-105 font-semibold"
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
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
                    {players.map(player => (
                        <Link
                            key={player.id}
                            href={`/assessments/player/${player.id}`}
                            className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-muted transition-all group"
                        >
                            <div className="w-16 h-16 rounded-full bg-muted overflow-hidden relative ring-2 ring-border group-hover:ring-primary transition-all">
                                {player.photo_url ? (
                                    <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                                ) : (
                                    <div className="flex items-center justify-center h-full text-xl font-bold text-muted-foreground">
                                        {player.name.charAt(0)}
                                    </div>
                                )}
                            </div>
                            <div className="text-center">
                                <p className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                                    #{player.number}
                                </p>
                                <p className="text-[10px] text-muted-foreground line-clamp-1">{player.name}</p>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>

            {/* Tarjetas de Resumen */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="card bg-gradient-to-br from-blue-600 to-blue-700 text-white p-6 rounded-2xl shadow-lg">
                    <div className="flex items-center justify-between mb-4">
                        <Activity className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{fieldTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.field_tests')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </div>

                <div className="card bg-gradient-to-br from-purple-600 to-purple-700 text-white p-6 rounded-2xl shadow-lg">
                    <div className="flex items-center justify-between mb-4">
                        <Target className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{strengthTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.strength_tests')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </div>

                <div className="card bg-gradient-to-br from-emerald-600 to-emerald-700 text-white p-6 rounded-2xl shadow-lg">
                    <div className="flex items-center justify-between mb-4">
                        <Zap className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{jumpTests.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.jump_tests')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </div>

                <div className="card bg-gradient-to-br from-orange-600 to-orange-700 text-white p-6 rounded-2xl shadow-lg">
                    <div className="flex items-center justify-between mb-4">
                        <TrendingUp className="w-8 h-8 opacity-80" />
                        <span className="text-3xl font-black">{bodyComposition.length}</span>
                    </div>
                    <p className="text-sm font-bold opacity-90">{t('assessments.body_comp')}</p>
                    <p className="text-xs opacity-70 mt-1">{t('assessments.last_month')}</p>
                </div>
            </div>

            {/* Gráficas del Equipo */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Gráfica de Velocidad */}
                <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                    <h3 className="text-sm font-black text-foreground mb-4 uppercase tracking-tight flex items-center gap-2">
                        <Activity className="w-4 h-4 text-blue-500" />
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
                                        borderRadius: '8px',
                                        border: '1px solid hsl(var(--border))',
                                        backgroundColor: 'hsl(var(--card))',
                                        fontSize: '12px'
                                    }}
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
                                        borderRadius: '8px',
                                        border: '1px solid hsl(var(--border))',
                                        backgroundColor: 'hsl(var(--card))',
                                        fontSize: '12px'
                                    }}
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
                                        borderRadius: '8px',
                                        border: '1px solid hsl(var(--border))',
                                        backgroundColor: 'hsl(var(--card))',
                                        fontSize: '12px'
                                    }}
                                />
                                <Bar dataKey="value" fill="#10b981" radius={[8, 8, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    )
}
