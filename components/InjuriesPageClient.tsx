'use client'

import { useState, useEffect } from 'react'
import { Activity, Stethoscope, Dumbbell, Calendar, Filter, Plus, X, Euro, PieChart as PieChartIcon, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import InjuryChart from './InjuryChart'
import BodyMap from './BodyMap'
import InjuryCalendar from './InjuryCalendar'
import { useRouter } from 'next/navigation'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from 'recharts'
import { PermissionGate } from '@/components/PermissionGate'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePermissions } from '@/hooks/usePermissions'
import { useMethodology } from '@/hooks/useMethodology'
import { cn } from '@/lib/utils'

interface InjuriesPageClientProps {
    injuries: any[]
    treatments: any[]
    sessions: any[]
}

export default function InjuriesPageClient({ injuries, treatments, sessions }: InjuriesPageClientProps) {
    const { t, language } = useI18n()
    const { phases, getTranslatedName } = useMethodology()
    const { canCreate, canUpdate, role: userRole } = usePermissions()
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    const [filter, setFilter] = useState<'all' | 'active' | 'recovered'>('all')
    const [showHistory, setShowHistory] = useState(false)
    const [showTypeSelector, setShowTypeSelector] = useState(false)

    // --- Statistics ---
    const active = injuries.filter(i => !i.competitive_discharge_date)
    const recovered = injuries.filter(i => i.competitive_discharge_date)

    const activeSorted = [...active].sort((a, b) => b.injury_date.localeCompare(a.injury_date))
    const recoveredSorted = [...recovered].sort((a, b) => b.injury_date.localeCompare(a.injury_date))

    const totalExposure = 8000
    const ratio = ((injuries.length / totalExposure) * 1000).toFixed(1)

    // --- Charts Data ---
    const typeCounts = injuries.reduce((acc, curr) => {
        const type = curr.injury_type || 'Otro'
        acc[type] = (acc[type] || 0) + 1
        return acc
    }, {} as Record<string, number>)

    const pieData = Object.entries(typeCounts).map(([name, value]): { name: string, value: number } => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        value: value as number
    })).sort((a, b) => b.value - a.value).slice(0, 5)

    const PIE_COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6']

    const monthCounts = injuries.reduce((acc, curr) => {
        const date = new Date(curr.injury_date)
        const key = date.toLocaleString(language === 'es' ? 'es-ES' : 'en-US', { month: 'short' })
        acc[key] = (acc[key] || 0) + 1
        return acc
    }, {} as Record<string, number>)

    const barData = Object.entries(monthCounts).map(([name, count]) => ({ name, count }))

    // --- Cost Calculation ---
    const calculateCost = (injury: any) => {
        const salary = injury.player?.monthly_salary || 0
        if (!salary) return 0
        const start = new Date(injury.injury_date)
        const end = injury.competitive_discharge_date ? new Date(injury.competitive_discharge_date) : new Date()
        const days = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
        return Math.max(0, days) * (salary / 30)
    }

    const totalCost = injuries.reduce((acc, curr) => acc + calculateCost(curr), 0)

    return (
        <div className="space-y-8 animate-fade-in pb-12">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-6 glass p-8 rounded-[2.5rem] shadow-xl border-white/20 dark:border-white/5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />

                <div className="relative z-10">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-xl">
                            <Activity className="text-primary w-6 h-6" />
                        </div>
                        <h1 className="text-3xl font-black text-foreground tracking-tight">{t('injuries.title')}</h1>
                    </div>
                    <p className="text-muted-foreground text-sm font-medium mt-1 ml-11 opacity-80">
                        {t('injuries.subtitle')}
                    </p>
                </div>

                <div className="relative z-10">
                    <PermissionGate resource="injuries" action="create">
                        <button
                            onClick={() => setShowTypeSelector(true)}
                            className="inline-flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl transition-all shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 font-black text-[10px] uppercase tracking-widest"
                        >
                            <Plus className="h-4 w-4" />
                            {t('injuries.new_injury_consultation')}
                        </button>
                    </PermissionGate>
                </div>
            </div>

            {/* KPI Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <KPIStatCard
                    title={t('injuries.active_injuries')}
                    value={active.length}
                    icon={Activity}
                    color="danger"
                    isActive={filter === 'active'}
                    onClick={() => setFilter('active')}
                />
                <KPIStatCard
                    title={t('injuries.recovered')}
                    value={recovered.length}
                    icon={Stethoscope}
                    color="success"
                    isActive={filter === 'recovered'}
                    onClick={() => setFilter('recovered')}
                />
                <KPIStatCard
                    title={t('injuries.total_history')}
                    value={injuries.length}
                    secondaryValue={`${ratio} / 1000h`}
                    icon={Dumbbell}
                    color="primary"
                    isActive={filter === 'all'}
                    onClick={() => setFilter('all')}
                />
                <KPIStatCard
                    title={t('injuries.estimated_cost' as any)}
                    value={new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(totalCost)}
                    icon={Euro}
                    color="warning"
                />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="premium-card p-6 h-[400px] flex flex-col bg-card/60 backdrop-blur-sm">
                    <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.15em] mb-8 flex items-center gap-2 opacity-80">
                        <PieChartIcon className="w-4 h-4 text-primary/60" />
                        {t('injuries.type_distribution')}
                    </h3>
                    <div className="flex-1 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="45%"
                                    innerRadius={70}
                                    outerRadius={100}
                                    paddingAngle={8}
                                    dataKey="value"
                                    stroke="none"
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} className="hover:opacity-80 transition-opacity outline-none" />
                                    ))}
                                </Pie>
                                <Tooltip
                                    content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                            return (
                                                <div className="bg-background/90 backdrop-blur-2xl border border-white/20 p-4 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.25)] animate-in zoom-in duration-300">
                                                    <p className="text-[10px] font-black text-muted-foreground uppercase mb-2 tracking-[0.2em]">{payload[0].name}</p>
                                                    <p className="text-xl font-black text-primary flex items-baseline gap-1">
                                                        {payload[0].value}
                                                        <span className="text-[10px] uppercase font-bold text-muted-foreground">{t('injuries.label' as any)}</span>
                                                    </p>
                                                </div>
                                            )
                                        }
                                        return null
                                    }}
                                />
                                <Legend
                                    verticalAlign="bottom"
                                    align="center"
                                    iconType="circle"
                                    layout="horizontal"
                                    wrapperStyle={{ paddingTop: '20px' }}
                                    formatter={(value) => <span className="text-[10px] font-black text-muted-foreground/60 uppercase tracking-widest px-2">{value}</span>}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="premium-card p-6 h-[400px] flex flex-col lg:col-span-2 bg-card/60 backdrop-blur-sm">
                    <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.15em] mb-8 flex items-center gap-2 opacity-80">
                        <TrendingUp className="w-4 h-4 text-primary/60" />
                        {t('injuries.monthly_frequency')}
                    </h3>
                    <div className="flex-1 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={1} />
                                        <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.6} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))', fontWeight: 700 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))', fontWeight: 700 }} />
                                <Tooltip
                                    cursor={{ fill: 'transparent' }}
                                    content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                            return (
                                                <div className="bg-background/90 backdrop-blur-2xl border border-white/20 p-4 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.2)] animate-in fade-in slide-in-from-bottom-2 duration-300">
                                                    <p className="text-[10px] font-black text-muted-foreground uppercase mb-2 tracking-[0.2em]">{payload[0].payload.name}</p>
                                                    <p className="text-xl font-black text-primary flex items-baseline gap-1">
                                                        {payload[0].value}
                                                        <span className="text-[10px] uppercase font-bold text-muted-foreground">{t('injuries.label' as any)}</span>
                                                    </p>
                                                </div>
                                            )
                                        }
                                        return null
                                    }}
                                />
                                <Bar dataKey="count" fill="url(#barGradient)" radius={[8, 8, 4, 4]} barSize={40} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Injury Calendar */}
            <div className="premium-card p-8 bg-card/60 backdrop-blur-sm">
                <InjuryCalendar injuries={injuries} treatments={treatments} sessions={sessions} phases={phases} />
            </div>

            {/* Main List Section */}
            <div className="space-y-8">
                <div className="flex justify-between items-center px-2">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-red-500/10 rounded-xl">
                            <Activity className="text-red-500 w-5 h-5" />
                        </div>
                        <h3 className="text-sm font-black text-foreground uppercase tracking-widest opacity-80">
                            {t('injuries.active_injuries')}
                        </h3>
                        <span className="bg-red-500/10 text-red-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-red-500/10 shadow-sm">
                            {active.length}
                        </span>
                    </div>

                    <div className="flex items-center gap-2 bg-muted/30 p-1 rounded-2xl border border-border/50">
                        <button
                            onClick={() => setShowHistory(false)}
                            className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${!showHistory ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground opacity-60'}`}
                        >
                            {t('common.active')}
                        </button>
                        <button
                            onClick={() => setShowHistory(true)}
                            className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${showHistory ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground opacity-60'}`}
                        >
                            {t('injuries.recovered')}
                        </button>
                    </div>
                </div>

                <div className="flex flex-col gap-4">
                    {(!showHistory ? activeSorted : recoveredSorted).length === 0 ? (
                        <div className="text-center py-20 bg-card/40 backdrop-blur-sm rounded-3xl border border-dashed border-border/50 flex flex-col items-center">
                            <Activity className="w-12 h-12 text-muted-foreground/10 mb-4" />
                            <p className="text-base font-bold uppercase tracking-widest opacity-40">{t('injuries.no_active_injuries')}</p>
                        </div>
                    ) : (
                        (!showHistory ? activeSorted : recoveredSorted).map(injury => (
                            <InjuryListItem key={injury.id} injury={injury} t={t} phases={phases} getTranslatedName={getTranslatedName} sessions={sessions} mounted={mounted} />
                        ))
                    )}
                </div>
            </div>

            {/* SELECTION MODAL */}
            {showTypeSelector && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in" onClick={() => setShowTypeSelector(false)}>
                    <div className="bg-card text-card-foreground border border-white/10 rounded-[2.5rem] p-10 max-w-2xl w-full shadow-2xl animate-in zoom-in-95 duration-300 relative overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full -mr-24 -mt-24 blur-3xl pointer-events-none" />

                        <div className="flex justify-between items-start mb-10 relative z-10">
                            <div>
                                <h2 className="text-3xl font-black text-foreground tracking-tight uppercase tracking-[0.05em]">{t('injuries.new_medical_entry')}</h2>
                                <p className="text-sm text-muted-foreground font-medium mt-1 opacity-60">{t('injuries.select_entry_type')}</p>
                            </div>
                            <button onClick={() => setShowTypeSelector(false)} className="p-3 hover:bg-muted rounded-2xl transition-all active:scale-95">
                                <X className="w-6 h-6 text-muted-foreground" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                            <Link
                                href="/injuries/new"
                                className="group p-8 rounded-[2rem] border-2 border-border/50 hover:border-primary hover:bg-primary/5 transition-all flex flex-col gap-6"
                            >
                                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6">
                                    <Activity className="w-8 h-8" />
                                </div>
                                <div>
                                    <h3 className="font-black text-xl text-foreground group-hover:text-primary transition-colors tracking-tight">{t('injuries.sports_injury')}</h3>
                                    <p className="text-xs text-muted-foreground mt-2 leading-relaxed font-medium opacity-60">{t('injuries.sports_injury_desc')}</p>
                                </div>
                            </Link>

                            {canCreate('medical_consultations') && (
                                <Link
                                    href="/consultations/new"
                                    onClick={() => setShowTypeSelector(false)}
                                    className="group p-8 rounded-[2rem] border-2 border-border/50 hover:border-emerald-500 hover:bg-emerald-500/5 transition-all flex flex-col gap-6"
                                >
                                    <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
                                        <Stethoscope className="w-8 h-8" />
                                    </div>
                                    <div>
                                        <h3 className="font-black text-xl text-foreground group-hover:text-emerald-600 transition-colors tracking-tight">{t('injuries.medical_consultation')}</h3>
                                        <p className="text-xs text-muted-foreground mt-2 leading-relaxed font-medium opacity-60">{t('injuries.medical_consultation_desc')}</p>
                                    </div>
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

function KPIStatCard({ title, value, secondaryValue, icon: Icon, color, isActive, onClick }: any) {
    const colorStyles = {
        primary: { bg: 'bg-primary/10', text: 'text-primary', value: 'text-foreground', bar: 'bg-primary' },
        success: { bg: 'bg-emerald-500/10', text: 'text-emerald-500', value: 'text-emerald-600 dark:text-emerald-400', bar: 'bg-emerald-500' },
        danger: { bg: 'bg-red-500/10', text: 'text-red-500', value: 'text-red-600 dark:text-red-400', bar: 'bg-red-500' },
        warning: { bg: 'bg-amber-500/10', text: 'text-amber-500', value: 'text-amber-600 dark:text-amber-400', bar: 'bg-amber-500' },
    }
    const styles = colorStyles[color as keyof typeof colorStyles]

    return (
        <div
            onClick={onClick}
            className={`premium-card p-5 relative overflow-hidden group transition-all duration-300 border-zinc-200 dark:border-white/5 ${onClick ? 'cursor-pointer' : ''} ${isActive ? 'shadow-lg border-primary/10 bg-primary/5' : 'hover:-translate-y-1'}`}
        >
            <div className={`absolute top-0 right-0 w-28 h-28 ${styles.bg} rounded-full -mr-14 -mt-14 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700`} />

            <div className="flex justify-between items-start relative z-10">
                <div className="flex-1 min-w-0">
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-2 opacity-60 italic truncate">{title}</p>
                    <h3 className={`text-4xl md:text-5xl font-black tracking-tighter ${styles.value} transition-transform duration-300 group-hover:scale-105 origin-left`}>
                        {value}
                    </h3>
                    {secondaryValue && (
                        <p className="text-[9px] font-black text-muted-foreground/30 mt-2 uppercase tracking-widest line-clamp-1">{secondaryValue}</p>
                    )}
                </div>
                <div className={`p-3 rounded-xl ${styles.bg} ${styles.text} shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-all duration-500 shrink-0`}>
                    <Icon className="h-5 w-5" />
                </div>
            </div>
            {isActive && <div className={`absolute bottom-0 left-0 h-1 ${styles.bar} w-full`} />}
        </div>
    )
}

function InjuryListItem({ injury, t, phases, getTranslatedName, sessions, mounted }: any) {
    const days = Math.floor((new Date().getTime() - new Date(injury.injury_date).getTime()) / (1000 * 60 * 60 * 24))

    const getTypeColor = (type: string) => {
        const t = type?.toLowerCase() || ''
        if (t.includes('muscular')) return 'bg-red-500/10 text-red-600 border-red-500/20 shadow-red-500/5'
        if (t.includes('ligamentosa')) return 'bg-blue-500/10 text-blue-600 border-blue-500/20 shadow-blue-500/5'
        if (t.includes('tendinosa')) return 'bg-amber-500/10 text-amber-600 border-amber-500/20 shadow-amber-500/5'
        if (t.includes('articular')) return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 shadow-emerald-500/5'
        if (t.includes('osea') || t.includes('ósea')) return 'bg-orange-500/10 text-orange-600 border-orange-500/20 shadow-orange-500/5'
        return 'bg-slate-500/10 text-slate-600 border-slate-500/20'
    }

    const getPhaseConfig = (injury: any) => {
        if (injury.competitive_discharge_date) return { color: '#10B981', lighter: '#10B9811A', label: (t('injuries.status_available' as any) || 'DISPONIBLE').toUpperCase() }
        let phaseSortOrder = 1
        if (injury.medical_discharge_date) phaseSortOrder = 2
        if (injury.sport_discharge_date) phaseSortOrder = 3
        const injurySessions = (sessions || []).filter((s: any) => s.injury_id === injury.id)
        if (injurySessions.length > 0) {
            const latest = [...injurySessions].sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime())[0]
            const sPhase = phases.find((p: any) => p.name_es === latest.phase || p.name_en === latest.phase || getTranslatedName(p) === latest.phase)
            if (sPhase && (sPhase.sort_order >= phaseSortOrder || sPhase.sort_order === 4)) phaseSortOrder = sPhase.sort_order
        }
        const targetPhase = phases.find((p: any) => p.sort_order === phaseSortOrder) || phases[0]
        if (!targetPhase) {
            return {
                color: '#3B82F6',
                lighter: '#3B82F61A',
                label: (t('common.loading') || 'CARGANDO').toUpperCase()
            }
        }
        return { color: targetPhase.color || '#3B82F6', lighter: targetPhase.color ? `${targetPhase.color}1A` : '#3B82F61A', label: getTranslatedName(targetPhase).toUpperCase() }
    }

    const phase = getPhaseConfig(injury)
    let criteria = { medical: [], sport: [], competitive: [] }
    try { criteria = typeof injury.recovery_criteria === 'string' ? JSON.parse(injury.recovery_criteria) : (injury.recovery_criteria || criteria) } catch (e) { }
    const all = [...(Array.isArray(criteria.medical) ? criteria.medical : []), ...(Array.isArray(criteria.sport) ? criteria.sport : []), ...(Array.isArray(criteria.competitive) ? criteria.competitive : [])]
    const completed = all.filter((c: any) => c.checked).length
    const pct = all.length > 0 ? Math.round((completed / all.length) * 100) : 0

    return (
        <Link href={`/injuries/${injury.id}`} className="block group transition-all">
            <div className="premium-card p-6 flex items-center justify-between bg-card hover:bg-muted/30 transition-all border-zinc-200 dark:border-white/5 rounded-3xl shadow-sm hover:shadow-xl hover:-translate-y-1">
                <div className="flex items-center gap-6 flex-1">
                    {/* Player Photo */}
                    <div className="w-14 h-14 rounded-full border-2 border-primary/20 p-0.5 overflow-hidden relative shrink-0 transition-transform duration-500 group-hover:scale-110">
                        <div className="w-full h-full rounded-full overflow-hidden border border-border bg-muted">
                            {injury.player?.photo_url ? (
                                <img src={injury.player.photo_url} alt={injury.player.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center font-black text-muted-foreground text-xl">{injury.player?.name?.charAt(0)}</div>
                            )}
                        </div>
                    </div>

                    {/* Injury Info */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3">
                            <div className={cn(
                                "w-2 h-2 rounded-full shrink-0 shadow-lg",
                                !injury.competitive_discharge_date ? "bg-red-500 shadow-red-500/50" : "bg-emerald-500 shadow-emerald-500/50"
                            )} />
                            <span className="font-black text-lg text-foreground truncate tracking-tight">{injury.diagnosis || t('injuries.diagnosis_pending')}</span>
                            <span className="text-xs font-bold text-muted-foreground opacity-40 ml-1 truncate tracking-wider">{injury.player?.name?.split(' ')[0]}</span>
                        </div>
                        <div className="flex items-center gap-4 mt-2">
                            <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border border-current/10 ${getTypeColor(injury.injury_type)}`}>
                                {injury.injury_type || 'General'}
                            </span>
                            <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-40 italic flex items-center gap-1.5">
                                <div className="w-1 h-1 rounded-full bg-muted-foreground/30" />
                                {injury.body_zone?.replace(/_/g, ' ')}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Progress & Days */}
                <div className="flex items-center gap-12 ml-6">
                    <div className="hidden lg:flex flex-col items-end gap-2">
                        <div className="flex justify-between w-32 text-[9px] font-black text-muted-foreground/40 uppercase tracking-[0.2em]">
                            <span>{t('injuries.progress' as any).toUpperCase()}</span>
                            <span className="text-foreground opacity-100">{pct}%</span>
                        </div>
                        <div className="w-32 h-2 bg-muted rounded-full overflow-hidden shadow-inner border border-white/5">
                            <div
                                className={cn(
                                    "h-full rounded-full transition-all duration-1000",
                                    pct < 33 ? "bg-red-500" : pct < 66 ? "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]" : "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                                )}
                                style={{ width: `${pct}%` }}
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="bg-muted/40 border border-white/5 px-4 py-2 rounded-2xl text-center min-w-[70px]">
                            <span className="block text-lg font-black text-foreground leading-none">{days}</span>
                            <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest mt-1 block">{t('injuries.days' as any).toUpperCase()}</span>
                        </div>
                        <div
                            className="px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] text-center min-w-[110px] shadow-sm border border-current/10"
                            style={{ backgroundColor: phase.lighter, color: phase.color }}
                        >
                            {phase.label}
                        </div>
                    </div>
                </div>
            </div>
        </Link>
    )
}
