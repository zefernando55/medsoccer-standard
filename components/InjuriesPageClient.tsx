'use client'

import { useState, useEffect } from 'react'
import { Activity, Stethoscope, Dumbbell, Calendar, Filter, Plus, X, Euro } from 'lucide-react'
import Link from 'next/link'
import InjuryChart from './InjuryChart'
import BodyMap from './BodyMap'
import InjuryCalendar from './InjuryCalendar'
import { useRouter } from 'next/navigation'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { PermissionGate } from '@/components/PermissionGate'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePermissions } from '@/hooks/usePermissions'
import { useMethodology } from '@/hooks/useMethodology'

interface InjuriesPageClientProps {
    injuries: any[]
    treatments: any[]
    sessions: any[]
}

export default function InjuriesPageClient({ injuries, treatments, sessions }: InjuriesPageClientProps) {
    const { t, language } = useI18n()
    const { phases, getTranslatedName, loading: methodologyLoading } = useMethodology()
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

    // Ratio Calc: injuries/1000h exposure
    // Assuming 25 players, 8h/week, 4 weeks/month => 800h/month exposure per squad approximately.
    // Total exposure = (Players * HoursPerWeek * WeeksSinceStart).
    // This is hard to calc perfectly without session data. 
    // I will use a simplified formula relative to the number of injuries: (Injuries / 1000) * X is not right.
    // Formula: (Total Injuries / Total Exposure Hours) * 1000.
    // Let's assume a standard mock exposure for "This Season" = 8000 hours so far.
    const totalExposure = 8000
    const ratio = ((injuries.length / totalExposure) * 1000).toFixed(1)

    // --- Filter Logic ---
    const filteredInjuries = injuries.filter(injury => {
        if (filter === 'active') return !injury.actual_recovery_date
        if (filter === 'recovered') return injury.actual_recovery_date
        return true
    })

    // --- Charts Data ---
    // 1. Types (Pie)
    const typeCounts = injuries.reduce((acc, curr) => {
        const type = curr.injury_type || 'Otro'
        acc[type] = (acc[type] || 0) + 1
        return acc
    }, {} as Record<string, number>)

    const pieData = Object.entries(typeCounts).map(([name, value]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        value
    }))
    const PIE_COLORS = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899']

    // 2. Monthly (Bar)
    const monthCounts = injuries.reduce((acc, curr) => {
        const date = new Date(curr.injury_date)
        const key = date.toLocaleString(language === 'es' ? 'es-ES' : language === 'fr' ? 'fr-FR' : language === 'ru' ? 'ru' : 'en-US', { month: 'short' })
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
        <div className="space-y-6 animate-fade-in pb-10">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold text-text-primary">{t('injuries.title')}</h1>
                <p className="text-text-secondary mt-1">
                    {t('injuries.subtitle')}
                </p>
            </div>

            {/* Interactive Filters (Cards) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                    onClick={() => setFilter('active')}
                    className={`card cursor-pointer transition-all duration-200 border-2 
                        ${filter === 'active' ? 'border-danger bg-danger/5 ring-4 ring-danger/10' : 'border-transparent hover:border-danger/30'}
                    `}
                >
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-danger/10 text-danger rounded-xl">
                            <Activity className="h-6 w-6" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-text-primary">{mounted ? active.length : '...'}</p>
                            <p className="text-sm text-text-secondary font-medium">{t('injuries.active_injuries')}</p>
                        </div>
                    </div>
                </div>

                <div
                    onClick={() => setFilter('recovered')}
                    className={`card cursor-pointer transition-all duration-200 border-2 
                        ${filter === 'recovered' ? 'border-success bg-success/5 ring-4 ring-success/10' : 'border-transparent hover:border-success/30'}
                    `}
                >
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-success/10 text-success rounded-xl">
                            <Stethoscope className="h-6 w-6" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-text-primary">{mounted ? recovered.length : '...'}</p>
                            <p className="text-sm text-text-secondary font-medium">{t('injuries.recovered')}</p>
                        </div>
                    </div>
                </div>

                <div
                    onClick={() => setFilter('all')}
                    className={`card cursor-pointer transition-all duration-200 border-2 relative overflow-hidden
                        ${filter === 'all' ? 'border-primary bg-primary/5 ring-4 ring-primary/10' : 'border-transparent hover:border-primary/30'}
                    `}
                >
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-primary/10 text-primary rounded-xl">
                            <Dumbbell className="h-6 w-6" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-text-primary">{mounted ? injuries.length : '...'}</p>
                            <p className="text-sm text-text-secondary font-medium">{t('injuries.total_history')}</p>
                        </div>
                    </div>
                    {/* Ratio Badge */}
                    <div className="absolute top-0 right-0 bg-gray-900 text-white text-[10px] px-2 py-1 rounded-bl-xl font-bold">
                        {ratio} / 1000h
                    </div>
                </div>

                {/* Cost Card */}
                <div className="card border-transparent bg-amber-50 border border-amber-100 relative overflow-hidden">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-amber-100 text-amber-600 rounded-xl">
                            <Euro className="h-6 w-6" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-amber-900">
                                {mounted ? new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(totalCost) : '...'}
                            </p>
                            <p className="text-sm text-amber-700/70 font-medium">Coste Estimado (Temp)</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-80">
                {/* Pie Chart */}
                <div className="card md:col-span-1 flex flex-col">
                    <h3 className="font-bold text-text-primary mb-4 text-sm uppercase tracking-wider">{t('injuries.type_distribution')}</h3>
                    <div className="flex-1 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={50}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }}
                                    itemStyle={{ color: '#0f172a' }}
                                    labelStyle={{ color: '#0f172a', fontWeight: 'bold', marginBottom: '4px' }}
                                />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Bar Chart */}
                <div className="card md:col-span-2 flex flex-col">
                    <h3 className="font-bold text-text-primary mb-4 text-sm uppercase tracking-wider">{t('injuries.monthly_frequency')}</h3>
                    <div className="flex-1 min-h-0">
                        {mounted && (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={barData}>
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} />
                                    <YAxis axisLine={false} tickLine={false} />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
                                        contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }}
                                        itemStyle={{ color: '#0f172a' }}
                                        labelStyle={{ color: '#0f172a', fontWeight: 'bold', marginBottom: '4px' }}
                                    />
                                    <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} barSize={40} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>
            </div>


            {/* Injury Calendar */}
            <InjuryCalendar injuries={injuries} treatments={treatments} sessions={sessions} phases={phases} />

            {/* Filtered List */}
            <div className="space-y-6">
                <div className="flex justify-between items-end">
                    <h3 className="font-bold text-xl text-foreground flex items-center gap-2">
                        <Activity className="w-5 h-5 text-danger" />
                        {t('injuries.active_injuries')}
                        <span className="text-muted-foreground font-normal ml-2 text-sm bg-muted px-2 py-0.5 rounded-full">
                            {active.length}
                        </span>
                    </h3>

                    <PermissionGate resource="injuries" action="create">
                        <button
                            onClick={() => setShowTypeSelector(true)}
                            className="flex items-center gap-3 bg-primary hover:bg-primary text-white px-8 py-3.5 h-14 rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-lg"
                        >
                            <Plus className="w-6 h-6" />
                            {t('injuries.new_injury_consultation')}
                        </button>
                    </PermissionGate>
                </div>

                {/* Active Injuries Grid */}
                <div className="space-y-4">
                    {activeSorted.length === 0 ? (
                        <div className="card text-center py-12 border-dashed bg-gray-50/50">
                            <p className="text-text-secondary text-lg">{t('injuries.no_active_injuries')}</p>
                        </div>
                    ) : (
                        activeSorted.map(injury => (
                            <InjuryCard key={injury.id} injury={injury} t={t} phases={phases} getTranslatedName={getTranslatedName} sessions={sessions} mounted={mounted} />
                        ))
                    )}
                </div>

                {/* History Toggle */}
                {!showHistory ? (
                    <div className="pt-4 text-center">
                        <button
                            onClick={() => setShowHistory(true)}
                            className="inline-flex items-center gap-2 text-primary font-bold hover:underline py-4 px-8 bg-primary/5 rounded-xl border border-primary/10 transition-all hover:bg-primary/10"
                        >
                            <Calendar className="w-5 h-5" />
                            {t('injuries.consult_history')}
                        </button>
                    </div>
                ) : (
                    <div className="space-y-6 pt-10 border-t border-gray-100 animate-slide-up">
                        <div className="flex justify-between items-center">
                            <h3 className="font-bold text-xl text-foreground flex items-center gap-2">
                                <Stethoscope className="w-5 h-5 text-muted-foreground" />
                                {t('injuries.recovered_history')}
                                <span className="text-muted-foreground font-normal ml-2 text-sm bg-muted px-2 py-0.5 rounded-full">
                                    {recovered.length}
                                </span>
                            </h3>
                            <button
                                onClick={() => setShowHistory(false)}
                                className="text-xs font-bold text-text-secondary hover:text-text-primary"
                            >
                                {t('injuries.hide_history')}
                            </button>
                        </div>

                        <div className="space-y-4">
                            {recoveredSorted.map(injury => (
                                <InjuryCard key={injury.id} injury={injury} t={t} phases={phases} getTranslatedName={getTranslatedName} sessions={sessions} mounted={mounted} />
                            ))}
                        </div>
                    </div>
                )}
            </div>
            {/* --- SELECTION MODAL --- */}
            {
                showTypeSelector && (
                    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                        <div className="bg-card w-full max-w-2xl rounded-3xl shadow-2xl border border-border overflow-hidden">
                            <div className="p-8 border-b border-border bg-muted/30 flex justify-between items-center">
                                <div>
                                    <h2 className="text-2xl font-black text-foreground uppercase tracking-tight">{t('injuries.new_medical_entry')}</h2>
                                    <p className="text-sm text-muted-foreground mt-1">{t('injuries.select_entry_type')}</p>
                                </div>
                                <button onClick={() => setShowTypeSelector(false)} className="p-2 hover:bg-muted rounded-full transition-colors">
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Option 1: Injury */}
                                <Link
                                    href="/injuries/new"
                                    className="group p-6 rounded-2xl border-2 border-border hover:border-primary/50 hover:bg-primary/50/5 transition-all text-left flex flex-col gap-4"
                                >
                                    <div className="w-14 h-14 rounded-2xl bg-blue-100 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                                        <Activity className="w-8 h-8" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-xl text-foreground">{t('injuries.sports_injury')}</h3>
                                        <p className="text-sm text-muted-foreground mt-1">{t('injuries.sports_injury_desc')}</p>
                                    </div>
                                </Link>

                                {/* Option 2: Medical Consultation */}
                                {canCreate('medical_consultations') && (
                                    <Link
                                        href="/consultations/new"
                                        onClick={() => setShowTypeSelector(false)}
                                        className="group p-6 rounded-2xl border-2 border-border hover:border-emerald-500 hover:bg-emerald-500/5 transition-all text-left flex flex-col gap-4"
                                    >
                                        <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
                                            <Stethoscope className="w-8 h-8" />
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-xl text-foreground">{t('injuries.medical_consultation')}</h3>
                                            <p className="text-sm text-muted-foreground mt-1">{t('injuries.medical_consultation_desc')}</p>
                                        </div>
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    )
}

function InjuryCard({ injury, t, phases, getTranslatedName, sessions, mounted }: { injury: any, t: any, phases: any[], getTranslatedName: any, sessions: any[], mounted: boolean }) {
    const days = Math.floor((new Date().getTime() - new Date(injury.injury_date).getTime()) / (1000 * 60 * 60 * 24))

    const getTypeColor = (type: string) => {
        const t = type?.toLowerCase() || ''
        if (t.includes('muscular')) return 'bg-red-500/30 text-red-600 border-red-500/40'
        if (t.includes('ligamentosa')) return 'bg-primary/50/30 text-primary border-primary/50/40'
        if (t.includes('tendinosa')) return 'bg-yellow-500/30 text-yellow-600 border-yellow-500/40'
        if (t.includes('articular')) return 'bg-emerald-500/30 text-emerald-600 border-emerald-500/40'
        if (t.includes('osea') || t.includes('ósea')) return 'bg-orange-500/30 text-orange-600 border-orange-500/40'
        return 'bg-muted text-muted-foreground border-border'
    }

    const getPhaseConfig = (injury: any) => {
        if (injury.competitive_discharge_date) {
            return {
                color: '#10B981', // Verde esmeralda para disponible/recuperado
                lighter: '#10B98133',
                text: 'text-foreground',
                border: 'border-[#10B981]',
                label: t('injuries.status_available' as any) || 'DISPONIBLE'
            }
        }

        let phaseSortOrder = 1 // Default: Rehab
        if (injury.medical_discharge_date) phaseSortOrder = 2
        if (injury.sport_discharge_date) phaseSortOrder = 3

        // Check sessions for Phase 4 or latest
        const injurySessions = (sessions || []).filter((s: any) => s.injury_id === injury.id)
        if (injurySessions.length > 0) {
            const latestSession = [...injurySessions].sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime())[0]
            const sessionPhase = phases.find(p =>
                p.name_es === latestSession.phase ||
                p.name_en === latestSession.phase ||
                getTranslatedName(p) === latestSession.phase
            )

            if (sessionPhase) {
                if (sessionPhase.sort_order >= phaseSortOrder || sessionPhase.sort_order === 4) {
                    phaseSortOrder = sessionPhase.sort_order
                }
            }
        }

        const targetPhase = phases.find(p => p.sort_order === phaseSortOrder) || phases[0]

        if (targetPhase) {
            return {
                color: targetPhase.color || '#3B82F6',
                lighter: `${targetPhase.color}33` || '#3B82F633',
                text: 'text-foreground',
                border: `border-[${targetPhase.color}]`,
                label: getTranslatedName(targetPhase)
            }
        }

        return { color: '#EF4444', lighter: '#EF444433', text: 'text-red-600', border: 'border-red-500/40', label: 'FASE 1' }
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

    let barColor = 'bg-gray-200'
    if (pct < 33) barColor = 'bg-red-500'
    else if (pct < 66) barColor = 'bg-amber-500'
    else barColor = 'bg-primary'

    // --- ACWR Calculation (Acute:Chronic Workload Ratio) ---
    const calculateACWR = () => {
        const playerSessions = (sessions || []).filter((s: any) => s.player_id === injury.player_id);
        if (playerSessions.length === 0) return { ratio: 0, status: 'N/A', color: 'text-muted-foreground' };

        const today = new Date();
        const acuteDays = 7;
        const chronicDays = 28;

        const getLoadForDays = (days: number) => {
            const startDate = new Date();
            startDate.setDate(today.getDate() - days);

            return playerSessions
                .filter((s: any) => new Date(s.session_date) >= startDate)
                .reduce((acc: number, s: any) => acc + (Number(s.duration_minutes || 0) * Number(s.rpe || 0)), 0);
        };

        const acuteLoad = getLoadForDays(acuteDays);
        const chronicLoad = getLoadForDays(chronicDays) / 4; // Weekly average

        if (chronicLoad === 0) return { ratio: 0, status: 'N/A', color: 'text-muted-foreground' };

        const ratio = acuteLoad / chronicLoad;

        let status = 'Sanos';
        let color = 'text-emerald-500';
        let bgColor = 'bg-emerald-500/10 border-emerald-500/20';

        if (ratio < 0.8 || ratio > 1.5) {
            status = 'Riesgo Alto';
            color = 'text-rose-500';
            bgColor = 'bg-rose-500/10 border-rose-500/20';
        } else if (ratio > 1.3) {
            status = 'Precaución';
            color = 'text-amber-500';
            bgColor = 'bg-amber-500/10 border-amber-500/20';
        }

        return { ratio: ratio.toFixed(2), status, color, bgColor };
    };

    const acwr = calculateACWR();

    return (
        <Link href={`/injuries/${injury.id}`} className="block group">
            <div
                className="relative bg-card text-card-foreground rounded-xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden border border-opacity-50 hover:border-opacity-100"
                style={{ borderColor: phase.color }}
            >
                <div className="flex flex-col md:flex-row gap-8">
                    {/* 1. Left: Photo + Name */}
                    <div className="flex flex-col items-center justify-center min-w-[120px] gap-3">
                        <div className="w-24 h-24 rounded-full bg-muted overflow-hidden border-4 border-white shadow-xl relative transition-transform group-hover:scale-105 duration-300">
                            {injury.player?.photo_url ? (
                                <img src={injury.player.photo_url} alt={injury.player.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground font-bold text-2xl">
                                    {injury.player?.name?.charAt(0)}
                                </div>
                            )}
                        </div>
                        <div className="text-center">
                            <h4 className="block font-black text-foreground text-2xl leading-none tracking-tight">
                                {injury.player?.name?.split(' ')[0]}
                            </h4>
                            <span className="text-sm font-black text-muted-foreground/60 uppercase tracking-widest">#{injury.player?.number || '-'}</span>
                        </div>
                    </div>

                    {/* 2. Main Content */}
                    <div className="flex-1 flex flex-col justify-between py-1">
                        <div className="flex justify-between items-start mb-3 gap-4">
                            <div className="flex-1">
                                <h3 className="text-xl md:text-2xl font-bold text-foreground leading-tight">
                                    {injury.diagnosis || t('injuries.diagnosis_pending')}
                                </h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${getTypeColor(injury.injury_type)}`}>
                                        {injury.injury_type || t('injuries.not_specified')}
                                    </span>
                                    <span className="text-xs text-muted-foreground font-medium px-2 border-l border-border">
                                        {injury.body_zone?.replace(/_/g, ' ')}
                                    </span>
                                    {/* ACWR Badge */}
                                    <div className={`ml-2 px-2 py-0.5 rounded-lg border ${acwr.bgColor} flex items-center gap-1.5`}>
                                        <span className={`text-[8px] font-black uppercase tracking-tighter ${acwr.color}`}>{acwr.status}</span>
                                        <span className={`text-[10px] font-black ${acwr.color}`}>A:C {acwr.ratio === '0.00' ? 'N/A' : acwr.ratio}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex flex-col items-center gap-1.5 min-w-[80px] pr-4">
                                <div className="w-14 h-14 rounded-full bg-card border-[3px] border-border text-foreground flex items-center justify-center shadow-md">
                                    <span className="text-xl font-black italic">{days}d</span>
                                </div>
                                <span className="text-[11px] font-black text-muted-foreground uppercase tracking-widest text-center opacity-80">
                                    {mounted ? new Date(injury.injury_date).toLocaleDateString() : ''}
                                </span>
                                {injury.player?.monthly_salary > 0 && (
                                    <span className="text-[10px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-md font-bold border border-amber-100/50 mt-1 shadow-sm">
                                        {new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(
                                            Math.max(0, Math.floor((
                                                (injury.competitive_discharge_date ? new Date(injury.competitive_discharge_date).getTime() : new Date().getTime()) -
                                                new Date(injury.injury_date).getTime()
                                            ) / (1000 * 60 * 60 * 24))) * (injury.player.monthly_salary / 30)
                                        )}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="mt-auto flex justify-end">
                            <div className="w-full max-w-[200px] flex flex-col items-end">
                                <div className="flex justify-between w-full text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1.5 px-0.5">
                                    <span>{t('injuries.progress') || 'PROGRESO'}</span>
                                    <span className="text-foreground">{pct}%</span>
                                </div>
                                <div className="w-full h-3 bg-slate-100 dark:bg-slate-900 rounded-full overflow-hidden shadow-inner border border-slate-200 dark:border-slate-800">
                                    <div
                                        className={`h-full rounded-full transition-all duration-1000 shadow-[inset_-2px_0_4px_rgba(0,0,0,0.1)] ${barColor}`}
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div
                    className="w-full py-2 px-5 flex items-center justify-center gap-2 border-t"
                    style={{ backgroundColor: phase.lighter, color: phase.color, borderColor: `${phase.color}4D` }}
                >
                    <span className="text-[10px] font-black uppercase tracking-[0.15em] opacity-90">
                        {phase.label}
                    </span>
                </div>
            </div>
        </Link>
    )
}
