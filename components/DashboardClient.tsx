'use client'

import React from 'react'
import { Activity, Users, TrendingUp, Dumbbell, PieChart as ChartPieIcon } from 'lucide-react'
import { useMethodology } from '@/hooks/useMethodology'
import InjuryChart from '@/components/InjuryChart'
import DashboardAlerts from '@/components/DashboardAlerts'
import Link from 'next/link'
import Image from 'next/image'
import { useI18n } from '@/lib/i18n/I18nContext'
import { getISOWeek } from 'date-fns'
import dynamic from 'next/dynamic'

const ResponsiveContainer = dynamic(() => import('recharts').then(mod => mod.ResponsiveContainer), { ssr: false, loading: () => <div className="h-full w-full bg-muted/5 animate-pulse rounded-2xl" /> })
const ComposedChart = dynamic(() => import('recharts').then(mod => mod.ComposedChart), { ssr: false })
const Line = dynamic(() => import('recharts').then(mod => mod.Line), { ssr: false })
const XAxis = dynamic(() => import('recharts').then(mod => mod.XAxis), { ssr: false })
const YAxis = dynamic(() => import('recharts').then(mod => mod.YAxis), { ssr: false })
const Tooltip = dynamic(() => import('recharts').then(mod => mod.Tooltip), { ssr: false })
const ReferenceArea = dynamic(() => import('recharts').then(mod => mod.ReferenceArea), { ssr: false })
const ReferenceLine = dynamic(() => import('recharts').then(mod => mod.ReferenceLine), { ssr: false })
const CartesianGrid = dynamic(() => import('recharts').then(mod => mod.CartesianGrid), { ssr: false })
const BarChart = dynamic(() => import('recharts').then(mod => mod.BarChart), { ssr: false })
const Bar = dynamic(() => import('recharts').then(mod => mod.Bar), { ssr: false })
const Cell = dynamic(() => import('recharts').then(mod => mod.Cell), { ssr: false })
const Area = dynamic(() => import('recharts').then(mod => mod.Area), { ssr: false })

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
                    <defs>
                        <linearGradient id="colorAcwr" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />

                    {/* Green Safe Zone */}
                    <ReferenceArea y1={0.8} y2={1.3} fill="#10b981" fillOpacity={0.08} strokeOpacity={0} />
                    <ReferenceLine y={1.5} stroke="#f59e0b" strokeDasharray="5 5" strokeOpacity={0.6} />

                    <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))', fontWeight: 800 }}
                        dy={10}
                    />
                    <YAxis
                        domain={[0, 2.5]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))', fontWeight: 800 }}
                    />
                    <Tooltip
                        cursor={false}
                        content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                                const val = Number(payload[0].value || 0).toFixed(2);
                                return (
                                    <div className="bg-background/90 backdrop-blur-2xl border border-white/20 p-4 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.2)] animate-in fade-in zoom-in duration-300">
                                        <p className="text-[10px] font-black text-muted-foreground uppercase mb-2 tracking-[0.2em]">{label}</p>
                                        <div className="flex items-center gap-3">
                                            <div className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.8)] animate-pulse"></div>
                                            <p className="text-base font-black tracking-tight">
                                                ACWR: <span className="text-red-500">{val}</span>
                                            </p>
                                        </div>
                                    </div>
                                )
                            }
                            return null
                        }}
                    />

                    <Area
                        type="monotone"
                        dataKey="acwr"
                        stroke="none"
                        fill="url(#colorAcwr)"
                        animationDuration={2000}
                    />

                    <Line
                        name={t('load.acwr_ratio')}
                        type="monotone"
                        dataKey="acwr"
                        stroke="#ef4444"
                        strokeWidth={4}
                        dot={{ r: 5, fill: '#ef4444', strokeWidth: 3, stroke: '#fff' }}
                        activeDot={{ r: 8, strokeWidth: 0, fill: '#ef4444' }}
                        animationDuration={1500}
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
                <defs>
                    <linearGradient id="barGradient" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.6} />
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity={1} />
                    </linearGradient>
                    <filter id="shadow">
                        <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.2" />
                    </filter>
                </defs>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="hsl(var(--border))" opacity={0.3} />
                <XAxis type="number" hide />
                <YAxis
                    dataKey="name"
                    type="category"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'hsl(var(--foreground))', fontWeight: 800 }}
                    width={100}
                />
                <Tooltip
                    cursor={{ fill: 'transparent', radius: 10 }}
                    content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                            return (
                                <div className="bg-background/90 backdrop-blur-2xl border border-white/20 p-3 rounded-2xl shadow-2xl animate-in slide-in-from-left-2 duration-300">
                                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">{payload[0].payload.name}</p>
                                    <p className="text-lg font-black text-primary flex items-center gap-2">
                                        {payload[0].value}
                                        <span className="text-[10px] font-bold text-muted-foreground uppercase">{t('injuries.label' as any)}</span>
                                    </p>
                                </div>
                            )
                        }
                        return null
                    }}
                />
                <Bar dataKey="value" radius={[0, 20, 20, 0]} barSize={20} animationDuration={1500}>
                    {data.map((entry, index) => (
                        <Cell
                            key={`cell-${index}`}
                            fill={entry.color || 'url(#barGradient)'}
                        />
                    ))}
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    )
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

    return (
        <div className="space-y-6 animate-fade-in pb-10">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-6 glass p-8 rounded-[2.5rem] shadow-xl border-white/20 dark:border-white/5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />

                <div className="relative z-10">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-xl">
                            <Activity className="text-primary w-6 h-6" />
                        </div>
                        <h1 className="text-3xl font-black text-foreground tracking-tight">{t('nav.dashboard')}</h1>
                        <span className="px-3 py-1 bg-primary text-white text-[9px] font-black rounded-lg uppercase tracking-[0.1em] shadow-lg shadow-primary/20">
                            {t('nav.profile')}: {profile?.role || t('common.unknown')}
                        </span>
                    </div>
                    <p className="text-muted-foreground text-sm font-medium mt-1 ml-11 opacity-80">
                        {t('dashboard.welcome')}
                    </p>
                </div>

                <div className="text-[10px] font-black bg-white/60 dark:bg-black/40 backdrop-blur-md px-4 py-2 rounded-xl text-muted-foreground border border-white/20 uppercase tracking-[0.15em] shadow-sm">
                    {mounted ? `${t('players.week_label')} ${getISOWeek(new Date())}, ${new Date().getFullYear()}` : ''}
                </div>
            </div>

            {/* 1. KPIs Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatsCard title={t('dashboard.active_injuries')} value={stats.lesionados} secondaryValue={`${injuryRatio}/1000h exp`} icon={Activity} color="danger" />
                <StatsCard title={t('dashboard.available_players')} value={stats.disponibles} secondaryValue={`${((stats.disponibles / (stats.totalPlayers || 1)) * 100).toFixed(0)}% Disp`} icon={Users} color="success" />
                <StatsCard
                    title={t('dashboard.days_lost_cost') || "DÍAS PERDIDOS (COSTE)"}
                    value={stats.totalDaysLost || 0}
                    secondaryValue={['admin', 'superadmin', 'owner'].includes(profile?.role || '')
                        ? (stats.totalCost > 0 ? `Est: ${new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(stats.totalCost)}` : "Total acumulado")
                        : "Est: -"}
                    icon={TrendingUp}
                    color="warning"
                />
                <StatsCard title={t('dashboard.training_load')} value={avgLoad} secondaryValue="UA Promedio" icon={Dumbbell} color={avgLoad > 2200 ? 'warning' : 'success'} />
            </div>

            {/* 2. Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Card 1: Status Pie */}
                <div className="premium-card flex flex-col p-6 bg-card/60 backdrop-blur-sm h-[400px]">
                    <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.15em] mb-6 flex items-center gap-2 opacity-80">
                        <ChartPieIcon className="w-4 h-4 text-primary/60" />
                        {t('players.status')}
                    </h3>
                    <div className="flex-1 min-h-0">
                        <InjuryChart data={statusData.map(d => ({
                            ...d,
                            name: d.name === 'Disponibles' ? (t('players.status_chart.available' as any) || 'DISPONIBLES') :
                                d.name === 'Readaptación' ? (t('players.status_chart.doubt' as any) || 'DUDAS') :
                                    d.name === 'Rehabilitación' ? (t('players.status_chart.injured' as any) || 'LESIONADOS') : d.name
                        }))} />
                    </div>
                </div>

                {/* Card 2: ACWR Chart */}
                <div className="premium-card flex flex-col p-6 bg-card/60 backdrop-blur-sm h-[400px]">
                    <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.15em] mb-6 flex items-center gap-2 opacity-80">
                        <Activity className="w-4 h-4 text-red-500/60" />
                        {t('load.team_acwr_risk')}
                    </h3>
                    <div className="flex-1 min-h-0">
                        <ACWRTeamChart data={teamAcwrData} />
                    </div>
                </div>

                {/* Card 3: Load Alerts */}
                <div className="premium-card flex flex-col p-6 bg-card/60 backdrop-blur-sm h-[400px] overflow-hidden">
                    <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.15em] mb-6 flex items-center gap-2 opacity-80">
                        <TrendingUp className="w-4 h-4 text-amber-500/60" />
                        {t('load.load_alerts')}
                    </h3>
                    <div className="flex-1 overflow-y-auto space-y-4 no-scrollbar custom-scrollbar pr-1">
                        {playersWithLoadAlerts.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground pb-8">
                                <Activity className="w-16 h-16 mb-4 opacity-10" />
                                <p className="text-sm font-black uppercase tracking-widest opacity-40">{t('load.all_in_order')}</p>
                                <p className="text-[10px] opacity-40 mt-1 uppercase tracking-wider">{t('load.no_load_alerts')}</p>
                            </div>
                        ) : (
                            <>
                                {/* Red Zone Players */}
                                {playersWithLoadAlerts.filter((p: any) => p.alertType === 'red').length > 0 && (
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-2 mb-3">
                                            <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
                                            <span className="text-[10px] font-black text-red-600 uppercase tracking-[0.15em]">{t('load.status_risk')}</span>
                                        </div>
                                        {playersWithLoadAlerts.filter((p: any) => p.alertType === 'red').map((player: any) => (
                                            <Link
                                                key={player.id}
                                                href={`/load/internal/${player.id}`}
                                                className="block p-4 bg-red-500/5 border border-red-500/10 rounded-2xl hover:bg-red-500/10 transition-all duration-300 group/item"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-red-500/20 shadow-lg relative transition-transform group-hover/item:scale-110">
                                                            {player.photo_url ? (
                                                                <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                                                            ) : (
                                                                <div className="w-full h-full bg-red-100 flex items-center justify-center text-red-600 font-black text-xs">
                                                                    {player.name.charAt(0)}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <span className="text-sm font-black text-foreground group-hover/item:text-red-600 transition-colors tracking-tight">{player.name}</span>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="text-[10px] font-black text-red-600 uppercase tracking-widest">ACWR: {player.acwr}</div>
                                                        <div className="flex flex-col items-end gap-1 mt-1.5">
                                                            {player.wellnessScore < 40 && <span className="text-[8px] font-black bg-red-600/10 text-red-700 px-2 py-0.5 rounded-lg uppercase tracking-tighter">Wellness: {player.wellnessScore}</span>}
                                                            {player.monotony > 2 && <span className="text-[8px] font-black bg-orange-600/10 text-orange-700 px-2 py-0.5 rounded-lg uppercase tracking-tighter">Monotonía: {player.monotony}</span>}
                                                        </div>
                                                    </div>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                )}

                                {/* Yellow Zone Players */}
                                {playersWithLoadAlerts.filter((p: any) => p.alertType === 'yellow').length > 0 && (
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-2 mb-3">
                                            <div className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]"></div>
                                            <span className="text-[10px] font-black text-amber-600 uppercase tracking-[0.15em]">{t('load.status_low')}</span>
                                        </div>
                                        {playersWithLoadAlerts.filter((p: any) => p.alertType === 'yellow').map((player: any) => (
                                            <Link
                                                key={player.id}
                                                href={`/load/internal/${player.id}`}
                                                className="block p-4 bg-amber-500/5 border border-amber-500/10 rounded-2xl hover:bg-amber-500/10 transition-all duration-300 group/item"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-amber-500/20 shadow-lg relative transition-transform group-hover/item:scale-110">
                                                            {player.photo_url ? (
                                                                <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                                                            ) : (
                                                                <div className="w-full h-full bg-amber-100 flex items-center justify-center text-amber-600 font-black text-xs">
                                                                    {player.name.charAt(0)}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <span className="text-sm font-black text-foreground group-hover/item:text-amber-600 transition-colors tracking-tight">{player.name}</span>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="text-[10px] font-black text-amber-600 uppercase tracking-widest">ACWR: {player.acwr}</div>
                                                        <div className="flex flex-col items-end gap-1 mt-1.5">
                                                            {(player.wellnessScore < 60 && player.acwr > 1.2) && <span className="text-[8px] font-black bg-amber-600/10 text-amber-700 px-2 py-0.5 rounded-lg uppercase tracking-tighter">Wellness: {player.wellnessScore}</span>}
                                                            {player.monotony > 2 && <span className="text-[8px] font-black bg-amber-600/10 text-amber-700 px-2 py-0.5 rounded-lg uppercase tracking-tighter">Monotonía: {player.monotony}</span>}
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
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

                {/* Left: Active Injuries */}
                <div className="premium-card p-0 overflow-hidden flex flex-col bg-card/60 backdrop-blur-sm border-white/10">
                    <div className="p-6 border-b border-border/50 flex justify-between items-center bg-muted/20">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-red-500/10 rounded-xl">
                                <Activity className="w-5 h-5 text-red-500" />
                            </div>
                            <h3 className="text-sm font-black text-foreground uppercase tracking-widest opacity-80">
                                {t('players.incidents_label')}
                            </h3>
                        </div>
                        <span className="text-[10px] font-black bg-red-500/10 text-red-600 px-4 py-1.5 rounded-full uppercase tracking-widest border border-red-500/20 shadow-sm">
                            {activeInjuries?.length || 0} {t('common.active')}
                        </span>
                    </div>

                    <div className="divide-y divide-border/50 flex-1 h-[680px] overflow-y-auto custom-scrollbar p-3 space-y-3">
                        {!activeInjuries || activeInjuries.length === 0 ? (
                            <div className="p-20 text-center text-muted-foreground flex flex-col items-center">
                                <Activity className="w-20 h-20 mb-6 opacity-10" />
                                <p className="text-lg font-black uppercase tracking-widest opacity-40">¡Plantilla al completo!</p>
                                <p className="text-sm opacity-40 mt-1 uppercase tracking-wider">{t('common.no_data')}</p>
                            </div>
                        ) : (
                            activeInjuries.map(injury => {
                                const days = Math.floor((new Date().getTime() - new Date(injury.injury_date).getTime()) / (1000 * 60 * 60 * 24))

                                const getTypeColor = (type: string) => {
                                    const t = type?.toLowerCase() || ''
                                    if (t.includes('muscular')) return 'bg-red-500/10 text-red-600 border-red-500/20'
                                    if (t.includes('ligamentosa')) return 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                                    if (t.includes('tendinosa')) return 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                    if (t.includes('articular')) return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                    if (t.includes('osea') || t.includes('ósea')) return 'bg-orange-500/10 text-orange-600 border-orange-500/20'
                                    return 'bg-slate-500/10 text-slate-600 border-slate-500/20'
                                }

                                const getPhaseConfig = (injury: any) => {
                                    if (injury.competitive_discharge_date) {
                                        return {
                                            color: '#10B981',
                                            lighter: '#10B9811A',
                                            label: (t('injuries.status_available' as any) || 'DISPONIBLE').toUpperCase()
                                        }
                                    }

                                    let phaseSortOrder = 1;
                                    if (injury.medical_discharge_date) phaseSortOrder = 2;
                                    if (injury.sport_discharge_date) phaseSortOrder = 3;

                                    const injurySessions = recentSessions.filter(s => s.injury_id === injury.id);
                                    if (injurySessions.length > 0) {
                                        const latest = [...injurySessions].sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime())[0];
                                        const sPhaseName = latest.phase || latest.readaptation_phase;
                                        const sPhase = phases.find(p => p.name_es === sPhaseName || p.name_en === sPhaseName || getTranslatedName(p) === sPhaseName);
                                        if (sPhase && (sPhase.sort_order >= phaseSortOrder || sPhase.sort_order === 4)) {
                                            phaseSortOrder = sPhase.sort_order;
                                        }
                                    }
                                    const targetPhase = phases.find(p => p.sort_order === phaseSortOrder) || phases[0]

                                    if (!targetPhase) {
                                        return {
                                            color: '#3B82F6',
                                            lighter: '#3B82F61A',
                                            label: (t('common.loading') || 'CARGANDO').toUpperCase()
                                        }
                                    }

                                    return {
                                        color: targetPhase.color || '#3B82F6',
                                        lighter: targetPhase.color ? `${targetPhase.color}1A` : '#3B82F61A',
                                        label: getTranslatedName(targetPhase).toUpperCase()
                                    }
                                }

                                const phase = getPhaseConfig(injury)
                                let criteria = { medical: [], sport: [], competitive: [] }
                                try {
                                    const parsed = typeof injury.recovery_criteria === 'string' ? JSON.parse(injury.recovery_criteria) : injury.recovery_criteria;
                                    if (parsed) criteria = parsed;
                                } catch (e) { }

                                const all = [...(Array.isArray(criteria.medical) ? criteria.medical : []), ...(Array.isArray(criteria.sport) ? criteria.sport : []), ...(Array.isArray(criteria.competitive) ? criteria.competitive : [])]
                                const completed = all.filter((c: any) => c.checked).length
                                const pct = all.length > 0 ? Math.round((completed / all.length) * 100) : 0

                                return (
                                    <Link key={injury.id} href={`/injuries/${injury.id}`} className="block group">
                                        <div className="relative bg-white/40 dark:bg-zinc-900/40 rounded-[1.5rem] shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-white/20 dark:border-white/5 hover:translate-x-1 group">
                                            <div className="p-6 flex gap-8 items-center">
                                                {/* Player Display */}
                                                <div className="flex flex-col items-center gap-3 shrink-0">
                                                    <div className="w-20 h-20 rounded-full bg-muted overflow-hidden border-2 border-white dark:border-zinc-800 shadow-xl relative transition-transform group-hover:scale-110 duration-300">
                                                        {injury.player?.photo_url ? (
                                                            <Image src={injury.player.photo_url} alt={injury.player.name} fill className="object-cover" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-muted-foreground font-black text-2xl">
                                                                {injury.player?.name?.charAt(0)}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="text-center">
                                                        <span className="block font-black text-foreground text-sm tracking-tight leading-none mb-1">
                                                            {injury.player?.name?.split(' ')[0]}
                                                        </span>
                                                        <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em] opacity-40 leading-none">#{injury.player?.number || '-'}</span>
                                                    </div>
                                                </div>

                                                {/* Info Display */}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex justify-between items-start mb-3">
                                                        <h4 className="text-xl font-black text-foreground truncate pr-4 tracking-tight group-hover:text-primary transition-colors">
                                                            {injury.diagnosis}
                                                        </h4>
                                                        <div className="bg-primary/5 text-primary text-xs font-black p-3 rounded-2xl border border-primary/10 shadow-inner flex flex-col items-center min-w-[50px]">
                                                            <span className="text-lg leading-none">{days}</span>
                                                            <span className="text-[8px] uppercase tracking-widest opacity-60">DÍAS</span>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2 mb-4">
                                                        <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border shadow-sm ${getTypeColor(injury.injury_type)}`}>
                                                            {injury.injury_type || 'General'}
                                                        </span>
                                                        <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-40 pl-2 border-l border-border">
                                                            {injury.body_zone?.replace(/_/g, ' ')}
                                                        </span>
                                                    </div>

                                                    <div className="w-full">
                                                        <div className="flex justify-between text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-2 opacity-50">
                                                            <span>Progreso</span>
                                                            <span>{pct}%</span>
                                                        </div>
                                                        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden shadow-inner">
                                                            <div
                                                                className={`h-full rounded-full transition-all duration-1000 ${pct < 33 ? 'bg-red-500' : pct < 66 ? 'bg-amber-500 shadow-[0_0_8px_#f59e0b]' : 'bg-emerald-500 shadow-[0_0_8px_#10b981]'}`}
                                                                style={{ width: `${pct}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Phase Tag */}
                                            <div
                                                className="w-full py-2.5 px-6 flex items-center justify-center gap-2 border-t border-white/10 dark:border-white/5"
                                                style={{ backgroundColor: phase.lighter }}
                                            >
                                                <span className="text-[10px] font-black uppercase tracking-[0.25em]" style={{ color: phase.color }}>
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

interface StatsCardProps {
    title: string
    value: string | number
    secondaryValue?: string
    icon: any
    color: 'primary' | 'success' | 'warning' | 'danger'
}

function StatsCard({ title, value, secondaryValue, icon: Icon, color }: StatsCardProps) {
    const colorClasses = {
        primary: { bg: 'bg-primary/10', text: 'text-primary', value: 'text-foreground' },
        success: { bg: 'bg-emerald-500/10', text: 'text-emerald-500', value: 'text-emerald-600 dark:text-emerald-400' },
        warning: { bg: 'bg-amber-500/10', text: 'text-amber-500', value: 'text-amber-600 dark:text-amber-400' },
        danger: { bg: 'bg-red-500/10', text: 'text-red-500', value: 'text-red-600 dark:text-red-400' },
    }
    const styles = colorClasses[color]

    return (
        <div className="premium-card p-5 relative overflow-hidden group hover:-translate-y-1 transition-all duration-300 border-zinc-200 dark:border-white/5">
            <div className={`absolute top-0 right-0 w-28 h-28 ${styles.bg} rounded-full -mr-14 -mt-14 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700`} />

            <div className="flex justify-between items-start relative z-10">
                <div className="flex-1 min-w-0">
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-2 opacity-60 italic truncate">{title}</p>
                    <div className="flex items-end gap-2 mt-1">
                        <h3 className={`text-6xl font-black tracking-tighter ${styles.value} transition-transform duration-300 group-hover:scale-105 origin-left`}>
                            {value}
                        </h3>
                    </div>
                    {secondaryValue && (
                        <p className="text-[9px] font-bold text-muted-foreground/30 mt-2 uppercase tracking-widest leading-relaxed line-clamp-1">
                            {secondaryValue}
                        </p>
                    )}
                </div>
                <div className={`p-3 rounded-xl ${styles.bg} ${styles.text} shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-all duration-500 shrink-0`}>
                    <Icon className="h-5 w-5" />
                </div>
            </div>

            <div className={`absolute bottom-0 left-0 h-1 w-0 group-hover:w-full transition-all duration-500 ${styles.bg}`} style={{ opacity: 0.5 }} />
        </div>
    )
}
