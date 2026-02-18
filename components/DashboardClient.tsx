'use client'

import React from 'react'
import { Activity, Users, TrendingUp, Dumbbell } from 'lucide-react'
import { useMethodology } from '@/hooks/useMethodology'
import InjuryChart from '@/components/InjuryChart'
import DashboardAlerts from '@/components/DashboardAlerts'
import Link from 'next/link'
import Image from 'next/image'
import { useI18n } from '@/lib/i18n/I18nContext'
import { ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, Tooltip, ReferenceArea, CartesianGrid, BarChart, Bar, Cell, PieChart, Pie, Legend } from 'recharts'
import { getISOWeek } from 'date-fns'

// ACWR Team Chart Component
function ACWRTeamChart({ data }: { data: any[] }) {
    const { t } = useI18n()
    if (!data || data.length === 0) {
        return <div className="h-full flex items-center justify-center text-muted-foreground text-sm">{t('load.no_data')}</div>
    }

    return (
        <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />

                    {/* Green Safe Zone */}
                    <ReferenceArea y1={0.8} y2={1.3} fill="#10b981" fillOpacity={0.25} strokeOpacity={0} />

                    <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                    />
                    <YAxis
                        domain={[0, 2.5]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                    />
                    <Tooltip
                        contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid hsl(var(--border))',
                            backgroundColor: 'hsl(var(--card))',
                            color: 'hsl(var(--foreground))',
                            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                        }}
                    />

                    <Line
                        name={t('load.acwr_ratio')}
                        type="monotone"
                        dataKey="acwr"
                        stroke="#ef4444"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#ef4444' }}
                    />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    )
}

function InjuryTypeChart({ data }: { data: any[] }) {
    const { t } = useI18n()
    if (!data || data.length === 0) return <div className="h-full flex items-center justify-center text-muted-foreground text-xs">{t('common.no_data')}</div>

    return (
        <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="hsl(var(--border))" />
                <XAxis type="number" hide />
                <YAxis
                    dataKey="name"
                    type="category"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                    width={100}
                />
                <Tooltip
                    cursor={{ fill: 'hsl(var(--muted)/0.5)' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', backgroundColor: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20}>
                    {data.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color || '#3b82f6'} />
                    ))}
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    )
}

interface DashboardAlert {
    id: string
    [key: string]: any
}

interface DashboardClientProps {
    profile: any
    stats: any
    injuryRatio: string
    currentWellness: string | number
    wellnessColor: 'success' | 'warning' | 'danger'
    avgLoad: number
    statusData: any[]
    wellnessChartData: any[]
    activeInjuries: any[]
    recentSessions: any[]
    todayAlerts: any[]
    historyAlerts: any[]
    teamAcwrData: any[]
    playersWithLoadAlerts: any[]
    injuryTypeCounts?: Record<string, number>
}

export default function DashboardClient({
    profile,
    stats,
    injuryRatio,
    currentWellness,
    wellnessColor,
    avgLoad,
    statusData,
    wellnessChartData,
    activeInjuries,
    recentSessions,
    todayAlerts,
    historyAlerts,
    teamAcwrData,
    playersWithLoadAlerts,
    injuryTypeCounts = {}
}: DashboardClientProps) {
    const { language, t } = useI18n()
    const { phases, getTranslatedName, getPhaseColor } = useMethodology()
    const [mounted, setMounted] = React.useState(false)

    React.useEffect(() => {
        setMounted(true)
    }, [])

    // Prepare Injury Type Data
    const injuryTypeData = Object.entries(injuryTypeCounts).map(([name, value]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        value,
        color: name.includes('muscul') ? '#ef4444' : name.includes('articul') ? '#3b82f6' : '#f59e0b'
    })).sort((a, b) => b.value - a.value)

    return (
        <div className="space-y-6 animate-fade-in pb-10">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold text-foreground">{t('nav.dashboard')}</h1>
                        <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-bold rounded uppercase tracking-wider">
                            {t('nav.profile')}: {profile?.role || t('common.unknown')}
                        </span>
                    </div>
                    <p className="text-muted-foreground text-sm">
                        {t('dashboard.welcome')}
                    </p>
                </div>

                <div className="text-sm bg-muted px-3 py-1 rounded-full text-muted-foreground font-medium">
                    {mounted ? `${t('players.week_label')} ${getISOWeek(new Date())}, ${new Date().getFullYear()}` : ''}
                </div>
            </div>

            {/* 1. KPIs Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatsCard title={t('dashboard.active_injuries')} value={stats.lesionados} secondaryValue={`${injuryRatio}/1000h exp`} icon={Activity} color="danger" />
                <StatsCard title={t('dashboard.available_players')} value={stats.disponibles} secondaryValue={`${((stats.disponibles / (stats.totalPlayers || 1)) * 100).toFixed(0)}% Disp`} icon={Users} color="success" />
                <StatsCard
                    title={t('dashboard.days_lost_cost') || "DÍAS PERDIDOS (TEMP)"}
                    value={stats.totalDaysLost || 0}
                    secondaryValue={stats.totalCost > 0 ? `Est: ${new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(stats.totalCost)}` : "Total acumulado"}
                    icon={TrendingUp}
                    color="warning"
                />
                <StatsCard title={t('dashboard.training_load')} value={avgLoad} secondaryValue="UA Promedio" icon={Dumbbell} color={avgLoad > 2200 ? 'warning' : 'success'} />
            </div>

            {/* 2. Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Card 1: Status Pie */}
                <div className="card flex flex-col p-5 bg-card text-card-foreground h-[380px]">
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <ChartPieIcon className="w-4 h-4 text-muted-foreground" />
                        {t('players.status')}
                    </h3>
                    <div className="flex-1 min-h-0">
                        <InjuryChart data={statusData.map(d => ({
                            ...d,
                            name: d.name === 'Disponibles' ? t('players.status_chart.available') :
                                d.name === 'Readaptación' ? t('players.status_chart.doubt') :
                                    d.name === 'Rehabilitación' ? t('players.status_chart.injured') : d.name
                        }))} />
                    </div>
                </div>

                {/* Card 2: ACWR Chart */}
                <div className="card flex flex-col p-5 bg-card text-card-foreground h-[380px]">
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <Activity className="w-4 h-4 text-red-500" />
                        {t('load.team_acwr_risk')}
                    </h3>
                    <div className="flex-1 min-h-0">
                        <ACWRTeamChart data={teamAcwrData} />
                    </div>
                </div>

                {/* Card 3: Load Alerts */}
                <div className="card flex flex-col p-5 bg-card text-card-foreground h-[380px] overflow-hidden">
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-amber-500" />
                        {t('load.load_alerts')}
                    </h3>
                    <div className="flex-1 overflow-y-auto space-y-3 no-scrollbar">
                        {playersWithLoadAlerts.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground">
                                <Activity className="w-12 h-12 mb-3 opacity-20" />
                                <p className="text-sm font-medium">{t('load.all_in_order')}</p>
                                <p className="text-xs opacity-60 mt-1">{t('load.no_load_alerts')}</p>
                            </div>
                        ) : (
                            <>
                                {/* Red Zone Players */}
                                {playersWithLoadAlerts.filter((p: any) => p.alertType === 'red').length > 0 && (
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 mb-2">
                                            <div className="w-2 h-2 rounded-full bg-red-500"></div>
                                            <span className="text-xs font-bold text-red-600 uppercase tracking-wider">{t('load.status_risk')}</span>
                                        </div>
                                        {playersWithLoadAlerts.filter((p: any) => p.alertType === 'red').map((player: any) => (
                                            <Link
                                                key={player.id}
                                                href={`/load/internal/${player.id}`}
                                                className="block p-3 bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/20 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/20 transition-colors"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        {player.photo_url ? (
                                                            <Image src={player.photo_url} alt={player.name} width={32} height={32} className="rounded-full object-cover" />
                                                        ) : (
                                                            <div className="w-8 h-8 rounded-full bg-red-200 dark:bg-red-800 flex items-center justify-center text-red-700 dark:text-red-300 font-bold text-xs">
                                                                {player.name.charAt(0)}
                                                            </div>
                                                        )}
                                                        <span className="text-sm font-bold text-foreground">{player.name}</span>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="text-xs font-black text-red-600">ACWR: {player.acwr}</div>
                                                        <div className="flex flex-col items-end gap-0.5 mt-1">
                                                            {player.wellnessScore < 40 && <span className="text-[9px] font-bold bg-red-100 text-red-700 px-1.5 rounded uppercase">Wellness: {player.wellnessScore}</span>}
                                                            {player.monotony > 2 && <span className="text-[9px] font-bold bg-orange-100 text-orange-700 px-1.5 rounded uppercase">Monotonía: {player.monotony}</span>}
                                                        </div>
                                                    </div>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                )}

                                {/* Yellow Zone Players */}
                                {playersWithLoadAlerts.filter((p: any) => p.alertType === 'yellow').length > 0 && (
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 mb-2">
                                            <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                                            <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">{t('load.status_low')}</span>
                                        </div>
                                        {playersWithLoadAlerts.filter((p: any) => p.alertType === 'yellow').map((player: any) => (
                                            <Link
                                                key={player.id}
                                                href={`/load/internal/${player.id}`}
                                                className="block p-3 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/20 rounded-xl hover:bg-amber-100 dark:hover:bg-amber-900/20 transition-colors"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        {player.photo_url ? (
                                                            <Image src={player.photo_url} alt={player.name} width={32} height={32} className="rounded-full object-cover" />
                                                        ) : (
                                                            <div className="w-8 h-8 rounded-full bg-amber-200 dark:bg-amber-800 flex items-center justify-center text-amber-700 dark:text-amber-300 font-bold text-xs">
                                                                {player.name.charAt(0)}
                                                            </div>
                                                        )}
                                                        <span className="text-sm font-bold text-foreground">{player.name}</span>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="text-xs font-black text-amber-600">ACWR: {player.acwr}</div>
                                                        <div className="flex flex-col items-end gap-0.5 mt-1">
                                                            {(player.wellnessScore < 60 && player.acwr > 1.2) && <span className="text-[9px] font-bold bg-amber-100 text-amber-700 px-1.5 rounded uppercase">Wellness: {player.wellnessScore}</span>}
                                                            {player.monotony > 2 && <span className="text-[9px] font-bold bg-amber-100 text-amber-700 px-1.5 rounded uppercase">Monotonía: {player.monotony}</span>}
                                                        </div>
                                                    </div>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* 3. Action Lists Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* Left: Active Injuries */}
                <div className="card p-0 overflow-hidden flex flex-col bg-card border-border">
                    <div className="p-5 border-b border-border flex justify-between items-center bg-muted/30">
                        <div className="flex items-center gap-2">
                            <Activity className="w-5 h-5 text-danger" />
                            <h3 className="text-lg font-bold text-foreground tracking-tight">
                                {t('players.incidents_label')}
                            </h3>
                        </div>
                        <span className="text-xs font-bold bg-danger/10 text-danger px-3 py-1 rounded-full uppercase tracking-wider">
                            {activeInjuries?.length || 0} {t('common.active')}
                        </span>
                    </div>

                    <div className="divide-y divide-border flex-1 h-[600px] overflow-y-auto no-scrollbar p-1">
                        {!activeInjuries || activeInjuries.length === 0 ? (
                            <div className="p-12 text-center text-muted-foreground">
                                <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                <p className="text-lg font-medium">🎉 ¡Plantilla al completo!</p>
                                <p className="text-sm opacity-60 mt-1">{t('common.no_data')}</p>
                            </div>
                        ) : (
                            activeInjuries.map(injury => {
                                const days = Math.floor((new Date().getTime() - new Date(injury.injury_date).getTime()) / (1000 * 60 * 60 * 24))

                                const getTypeColor = (type: string) => {
                                    const t = type?.toLowerCase() || ''
                                    if (t.includes('muscular')) return 'bg-red-100 text-red-700 border-red-200'
                                    if (t.includes('ligamentosa')) return 'bg-blue-100 text-primary border-blue-200'
                                    if (t.includes('tendinosa')) return 'bg-yellow-100 text-yellow-700 border-yellow-200'
                                    if (t.includes('articular')) return 'bg-green-100 text-green-700 border-green-200'
                                    if (t.includes('osea') || t.includes('ósea')) return 'bg-orange-100 text-orange-700 border-orange-200'
                                    return 'bg-gray-100 text-gray-700 border-gray-200'
                                }
                                const getPhaseConfig = (injury: any) => {
                                    if (injury.competitive_discharge_date) {
                                        return {
                                            color: '#10B981',
                                            lighter: '#10B98133',
                                            text: 'text-foreground',
                                            border: 'border-[#10B981]',
                                            label: (t('injuries.status_available' as any) || 'DISPONIBLE').toUpperCase()
                                        }
                                    }

                                    let phaseSortOrder = 1;
                                    if (injury.medical_discharge_date) phaseSortOrder = 2;
                                    if (injury.sport_discharge_date) phaseSortOrder = 3;

                                    // Check sessions for latest or Phase 4
                                    const injurySessions = recentSessions.filter(s => s.injury_id === injury.id);
                                    if (injurySessions.length > 0) {
                                        const latest = [...injurySessions].sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime())[0];
                                        const sPhaseName = latest.phase || latest.readaptation_phase;
                                        const sPhase = phases.find(p =>
                                            p.name_es === sPhaseName ||
                                            p.name_en === sPhaseName ||
                                            getTranslatedName(p) === sPhaseName
                                        );

                                        if (sPhase) {
                                            if (sPhase.sort_order >= phaseSortOrder || sPhase.sort_order === 4) {
                                                phaseSortOrder = sPhase.sort_order;
                                            }
                                        }
                                    }

                                    const targetPhase = phases.find(p => p.sort_order === phaseSortOrder) || phases[0];

                                    if (targetPhase) {
                                        return {
                                            color: targetPhase.color || '#3B82F6',
                                            lighter: `${targetPhase.color}33` || '#3B82F633',
                                            text: 'text-foreground',
                                            border: `border-[${targetPhase.color}]`,
                                            label: getTranslatedName(targetPhase).toUpperCase()
                                        }
                                    }

                                    return { color: '#EF4444', lighter: '#EF444433', text: 'text-red-700', border: 'border-red-500/30', label: 'FASE 1' }
                                }

                                const phase = getPhaseConfig(injury)

                                // Progress calculation
                                let criteria = { medical: [], sport: [], competitive: [] }
                                try {
                                    if (typeof injury.recovery_criteria === 'string') {
                                        criteria = JSON.parse(injury.recovery_criteria)
                                    } else if (injury.recovery_criteria) {
                                        criteria = injury.recovery_criteria
                                    }
                                } catch (e) { }

                                const all = [...(Array.isArray(criteria.medical) ? criteria.medical : []), ...(Array.isArray(criteria.sport) ? criteria.sport : []), ...(Array.isArray(criteria.competitive) ? criteria.competitive : [])]
                                const completed = all.filter((c: any) => c.checked).length
                                const pct = all.length > 0 ? Math.round((completed / all.length) * 100) : 0

                                return (
                                    <Link
                                        href={`/injuries/${injury.id}`}
                                        key={injury.id}
                                        className="block group p-1"
                                    >
                                        <div className={`
                                            relative bg-white dark:bg-zinc-900 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden
                                            border ${phase.border} border-opacity-30 hover:border-opacity-100
                                        `}>
                                            <div className="p-4 flex gap-6">
                                                {/* Player Column */}
                                                <div className="flex flex-col items-center justify-center min-w-[90px] gap-2">
                                                    <div className="w-20 h-20 rounded-full bg-gray-100 dark:bg-zinc-800 overflow-hidden border-2 border-white dark:border-zinc-700 shadow-md relative transition-transform group-hover:scale-110 duration-300">
                                                        {injury.player?.photo_url ? (
                                                            <Image src={injury.player.photo_url} alt={injury.player.name} fill className="object-cover" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-gray-400 font-black text-xl">
                                                                {injury.player?.name?.charAt(0)}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="text-center">
                                                        <span className="block font-black text-gray-900 dark:text-gray-100 text-sm truncate max-w-[100px] leading-tight">
                                                            {injury.player?.name?.split(' ')[0]}
                                                        </span>
                                                        <span className="text-[10px] font-black text-gray-400 opacity-60 uppercase tracking-widest">#{injury.player?.number || '-'}</span>
                                                    </div>
                                                </div>

                                                {/* Diagnosis Column */}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 truncate pr-2">
                                                            {injury.diagnosis}
                                                        </h4>
                                                        <div className="flex flex-col items-center gap-0.5">
                                                            <div className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 flex items-center justify-center shadow-sm">
                                                                <span className="text-xs font-bold text-gray-900 dark:text-gray-100">{days}d</span>
                                                            </div>
                                                            <span className="text-[8px] font-bold text-gray-400 uppercase">
                                                                {mounted ? new Date(injury.injury_date).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { day: '2-digit', month: 'short' }) : ''}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2 mb-3">
                                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${getTypeColor(injury.injury_type)}`}>
                                                            {injury.injury_type || 'General'}
                                                        </span>
                                                        <span className="text-[10px] text-gray-400 font-medium px-2 border-l border-gray-200 dark:border-zinc-700">
                                                            {injury.body_zone?.replace(/_/g, ' ')}
                                                        </span>
                                                    </div>

                                                    <div className="w-full">
                                                        <div className="flex justify-between text-[8px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                                                            <span>{t('injuries.progress')}</span>
                                                            <span>{pct}%</span>
                                                        </div>
                                                        <div className="w-full h-1 bg-gray-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full transition-all duration-500 ${pct < 33 ? 'bg-red-500' : pct < 66 ? 'bg-amber-500' : 'bg-green-500'}`}
                                                                style={{ width: `${pct}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Phase Footer */}
                                            <div
                                                className="w-full py-1.5 px-4 flex items-center justify-center gap-2 border-t border-opacity-30"
                                                style={{
                                                    backgroundColor: phase.lighter.startsWith('#') ? phase.lighter : undefined,
                                                    borderColor: phase.color
                                                }}
                                            >
                                                <span className="text-[9px] font-bold uppercase tracking-[0.15em]" style={{ color: phase.color }}>
                                                    {phase.label}
                                                </span>
                                            </div>
                                        </div>
                                    </Link>
                                )
                            })
                        )}
                    </div>
                </div>

                {/* Right: Alerts & Notifications */}
                <DashboardAlerts todayAlerts={todayAlerts} historyAlerts={historyAlerts} />

            </div>
        </div>
    )
}

function ChartPieIcon({ className }: { className?: string }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
            <path d="M22 12A10 10 0 0 0 12 2v10z" />
        </svg>
    )
}

interface StatsCardProps {
    title: string
    value: string | number
    secondaryValue?: string
    icon: any
    color: 'primary' | 'success' | 'warning' | 'danger'
}

function StatsCard({ title, value, secondaryValue, icon: Icon, color }: StatsCardProps) {
    const colorClasses = {
        primary: { bg: 'bg-primary/50/10', text: 'text-primary/50', value: 'text-foreground' },
        success: { bg: 'bg-emerald-500/10', text: 'text-emerald-500', value: 'text-emerald-600 dark:text-emerald-400' },
        warning: { bg: 'bg-amber-500/10', text: 'text-amber-500', value: 'text-amber-600 dark:text-amber-400' },
        danger: { bg: 'bg-red-500/10', text: 'text-red-500', value: 'text-red-600 dark:text-red-400' },
    }
    const styles = colorClasses[color]

    return (
        <div className="card hover:border-primary/20 transition-all duration-200">
            <div className="flex justify-between items-start">
                <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{title}</p>
                    <div className="flex items-end gap-2 mt-1">
                        <h3 className={`text-2xl font-black ${styles.value}`}>
                            {value}
                        </h3>
                    </div>
                    {secondaryValue && (
                        <p className="text-[10px] font-bold text-muted-foreground/60 mt-0.5">
                            {secondaryValue}
                        </p>
                    )}
                </div>
                <div className={`p-2.5 rounded-lg ${styles.bg} ${styles.text}`}>
                    <Icon className="h-5 w-5" />
                </div>
            </div>
        </div>
    )
}
