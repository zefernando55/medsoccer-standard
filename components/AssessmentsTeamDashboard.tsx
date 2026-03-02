'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { Activity, TrendingUp, Zap, Target, Users, Plus, Heart, Gauge, X, Trash2, Edit2, ChevronRight, ShieldAlert, Calendar, Lock } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePermissions } from '@/hooks/usePermissions'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { usePlan } from '@/hooks/usePlan'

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
    const { t, language } = useI18n()
    const { can } = usePermissions()
    const router = useRouter()
    const { hasFeature, canAccess } = usePlan()
    const [modalData, setModalData] = useState<{ type: string, title: string, data: any[] } | null>(null)
    const supabase = createClient()
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    const handleDelete = async (id: string, table: string) => {
        if (!confirm(t('common.confirm_delete'))) return

        try {
            const { error } = await supabase.from(table).delete().eq('id', id)
            if (error) throw error
            router.refresh()
            setModalData(prev => prev ? { ...prev, data: prev.data.filter(d => d.id !== id) } : null)
        } catch (err) {
            console.error(err)
            alert('Ocurrió un error')
        }
    }

    const TestListModal = () => {
        if (!modalData) return null

        return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-300" onClick={() => setModalData(null)} />
                <div className="relative w-full max-w-4xl max-h-[85vh] bg-white dark:bg-zinc-900 rounded-[3rem] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in slide-in-from-bottom-8 duration-500">
                    <div className="p-8 border-b border-border/50 flex items-center justify-between bg-card/50 backdrop-blur-xl sticky top-0 z-20">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-primary/10 rounded-2xl">
                                <Activity className="w-6 h-6 text-primary" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
                                    {modalData.title}
                                    <span className="bg-primary/10 text-primary px-3 py-1 rounded-xl text-xs font-black shadow-inner">{modalData.data.length}</span>
                                </h2>
                                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mt-0.5 opacity-60 italic">{t('assessments.last_month')}</p>
                            </div>
                        </div>
                        <button onClick={() => setModalData(null)} className="w-12 h-12 flex items-center justify-center hover:bg-muted text-muted-foreground rounded-2xl transition-all hover:rotate-90">
                            <X className="w-6 h-6" />
                        </button>
                    </div>

                    <div className="overflow-y-auto p-8 custom-scrollbar space-y-4">
                        {modalData.data.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 opacity-30 italic">
                                <Users className="w-16 h-16 mb-4" />
                                <p className="text-sm font-black uppercase tracking-widest">{t('common.empty' as any) || "SIN REGISTROS"}</p>
                            </div>
                        ) : (
                            modalData.data.map((item: any) => {
                                const player = players.find(p => p.id === item.player_id)
                                const date = new Date(item.date || item.assessment_date || item.created_at).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { day: '2-digit', month: 'long' })

                                let tableName = ''
                                if (modalData.type === 'field') tableName = 'field_tests'
                                if (modalData.type === 'strength') tableName = item.category === 'max_strength' ? 'strength_assessments' : 'performance_test_results'
                                if (modalData.type === 'jump') tableName = 'jump_tests'
                                if (modalData.type === 'body') tableName = 'body_composition'
                                if (modalData.type === 'mobility') tableName = 'mobility_assessments'

                                const itemDate = item.date || item.assessment_date || item.test_date || item.created_at
                                const dateValue = itemDate ? (typeof itemDate === 'string' ? itemDate.split('T')[0] : new Date(itemDate).toISOString().split('T')[0]) : ''

                                return (
                                    <div key={item.id} className="flex items-center justify-between p-6 rounded-[2rem] bg-muted/20 hover:bg-muted/40 border border-border/50 group transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                                        <div className="flex items-center gap-5">
                                            <div className="w-14 h-14 rounded-full bg-muted border-2 border-white dark:border-zinc-800 shadow-lg overflow-hidden relative group-hover:scale-110 transition-transform">
                                                {player?.photo_url ? <img src={player.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center font-black text-xl text-muted-foreground opacity-30">{player?.name[0]}</div>}
                                            </div>
                                            <div>
                                                <p className="font-black text-base text-foreground tracking-tight">{player?.name || '---'}</p>
                                                <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">
                                                    <span className="flex items-center gap-1.5 italic"><Calendar className="w-3 h-3" /> {date}</span>
                                                    <span className="w-1 h-1 rounded-full bg-border" />
                                                    <span className="text-primary font-black">
                                                        {modalData.type === 'field' && (item.test_type || (item.sprint_10m ? 'Sprint' : 'Field Test'))}
                                                        {modalData.type === 'strength' && (item.test_type_name || item.movement || 'Strength')}
                                                        {modalData.type === 'jump' && (item.test_type || 'Jump')}
                                                        {modalData.type === 'body' && `Peso: ${item.weight || '-'}kg`}
                                                        {modalData.type === 'mobility' && (item.test_name || 'Mobility')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {can('assessments', 'update') && (
                                                <button
                                                    onClick={() => router.push(`/assessments/new?player=${item.player_id}&type=${modalData.type}&date=${dateValue}`)}
                                                    className="p-3 text-primary hover:bg-primary/10 rounded-xl transition-all opacity-0 group-hover:opacity-100 translate-x-4 group-hover:translate-x-0"
                                                    title="Editar"
                                                >
                                                    <Edit2 size={18} strokeWidth={2.5} />
                                                </button>
                                            )}
                                            {can('assessments', 'delete') && (
                                                <button
                                                    onClick={() => handleDelete(item.id, tableName)}
                                                    className="p-3 text-rose-500 hover:bg-rose-500/10 rounded-xl transition-all opacity-0 group-hover:opacity-100 translate-x-4 group-hover:translate-x-0 delay-75"
                                                    title="Eliminar"
                                                >
                                                    <Trash2 size={18} strokeWidth={2.5} />
                                                </button>
                                            )}
                                            <div className="w-10 h-10 flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
                                                <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                                            </div>
                                        </div>
                                    </div>
                                )
                            })
                        )}
                    </div>
                </div>
            </div>
        )
    }

    const field10 = [...fieldTests.filter(t => t.sprint_10m).map(t => Number(t.sprint_10m)), ...genericAssessments.filter(t => t.field_10m).map(t => Number(t.field_10m))]
    const field20 = fieldTests.filter(t => t.sprint_20m).map(t => Number(t.sprint_20m))
    const field30 = [...fieldTests.filter(t => t.sprint_30m).map(t => Number(t.sprint_30m)), ...genericAssessments.filter(t => t.field_30m).map(t => Number(t.field_30m))]
    const fieldTestsAvg = {
        sprint10m: field10.length > 0 ? field10.reduce((acc, v) => acc + v, 0) / field10.length : 0,
        sprint20m: field20.length > 0 ? field20.reduce((acc, v) => acc + v, 0) / field20.length : 0,
        sprint30m: field30.length > 0 ? field30.reduce((acc, v) => acc + v, 0) / field30.length : 0,
    }
    const sSquat = [
        ...strengthTests.filter(t => t.squat_1rm).map(t => Number(t.squat_1rm)),
        ...genericAssessments.filter(t => t.fgen_rm_sq).map(t => Number(t.fgen_rm_sq)),
        ...performanceResults.filter(t => t.test_type_name?.toLowerCase().includes('squat') || t.test_type_name?.toLowerCase().includes('sentadilla')).map(t => Number(t.value_bilateral || t.value_left || t.value_right || 0))
    ].filter(v => v > 0)

    const sBench = [
        ...strengthTests.filter(t => t.bench_press_1rm).map(t => Number(t.bench_press_1rm)),
        ...genericAssessments.filter(t => t.fgen_rm_bp).map(t => Number(t.fgen_rm_bp)),
        ...performanceResults.filter(t => t.test_type_name?.toLowerCase().includes('bench') || t.test_type_name?.toLowerCase().includes('banca')).map(t => Number(t.value_bilateral || t.value_left || t.value_right || 0))
    ].filter(v => v > 0)

    const sDead = [
        ...strengthTests.filter(t => t.deadlift_1rm).map(t => Number(t.deadlift_1rm)),
        ...genericAssessments.filter(t => t.fgen_rm_pd).map(t => Number(t.fgen_rm_pd)),
        ...performanceResults.filter(t => t.test_type_name?.toLowerCase().includes('deadlift') || t.test_type_name?.toLowerCase().includes('peso muerto')).map(t => Number(t.value_bilateral || t.value_left || t.value_right || 0))
    ].filter(v => v > 0)

    const strengthAvg = {
        squat: sSquat.length > 0 ? sSquat.reduce((acc, v) => acc + v, 0) / sSquat.length : 0,
        bench: sBench.length > 0 ? sBench.reduce((acc, v) => acc + v, 0) / sBench.length : 0,
        deadlift: sDead.length > 0 ? sDead.reduce((acc, v) => acc + v, 0) / sDead.length : 0,
    }
    const jCMJ = [...jumpTests.filter(t => t.cmj_height).map(t => Number(t.cmj_height)), ...genericAssessments.filter(t => t.cmj_height).map(t => Number(t.cmj_height))]
    const jSJ = jumpTests.filter(t => t.sj_height).map(t => Number(t.sj_height))
    const jDJ = jumpTests.filter(t => t.dj_height).map(t => Number(t.dj_height))
    const jumpAvg = {
        cmj: jCMJ.length > 0 ? jCMJ.reduce((acc, v) => acc + v, 0) / jCMJ.length : 0,
        sj: jSJ.length > 0 ? jSJ.reduce((acc, v) => acc + v, 0) / jSJ.length : 0,
        dj: jDJ.length > 0 ? jDJ.reduce((acc, v) => acc + v, 0) / jDJ.length : 0,
    }
    const speedChartData = [{ name: '10m', value: fieldTestsAvg.sprint10m }, { name: '20m', value: fieldTestsAvg.sprint20m }, { name: '30m', value: fieldTestsAvg.sprint30m }]
    const strengthChartData = [{ name: 'Squat', value: strengthAvg.squat }, { name: 'Bench', value: strengthAvg.bench }, { name: 'Deadlift', value: strengthAvg.deadlift }]
    const jumpChartData = [{ name: 'CMJ', value: jumpAvg.cmj }, { name: 'SJ', value: jumpAvg.sj }, { name: 'DJ', value: jumpAvg.dj }]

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

    if (!mounted) return null

    if (!canAccess('assessments_manual')) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center animate-fade-in">
                <div className="w-20 h-20 bg-amber-500/10 rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-amber-500/5">
                    <Lock className="w-10 h-10 text-amber-500" />
                </div>
                <h2 className="text-2xl font-black text-foreground uppercase tracking-tight">Valoraciones Bloqueadas</h2>
                <p className="text-muted-foreground mt-3 max-w-md font-medium">
                    El módulo de valoraciones (fuerza, movilidad, salto, etc.) está disponible a partir del plan <span className="text-primary font-bold">Avanzado</span>.
                </p>
                <button
                    onClick={() => router.back()}
                    className="mt-8 px-8 py-3 bg-primary text-white font-black rounded-2xl text-xs uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg shadow-primary/20"
                >
                    Volver atrás
                </button>
            </div>
        )
    }

    return (
        <div className="space-y-8 animate-fade-in pb-12">
            <TestListModal />

            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-6 glass p-8 rounded-[2.5rem] shadow-xl border-white/20 dark:border-white/5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col items-center md:items-start text-center md:text-left">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-xl shadow-inner">
                            <Target className="text-primary w-6 h-6" />
                        </div>
                        <h1 className="text-3xl font-black text-foreground tracking-tight uppercase tracking-widest">{t('assessments.title')}</h1>
                    </div>
                    <p className="text-muted-foreground text-sm font-medium mt-1 ml-1 opacity-60 italic">
                        {t('assessments.subtitle')}
                    </p>
                </div>

                {can('assessments', 'create') && (
                    <Link
                        href="/assessments/new"
                        className="relative z-10 flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-8 py-3.5 rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-widest"
                    >
                        <Plus className="w-5 h-5" />
                        {t('assessments.new_btn')}
                    </Link>
                )}
            </div>

            {/* Players Selection Bar */}
            <div className="premium-card p-10 bg-card/60 backdrop-blur-md">
                <div className="flex items-center gap-3 mb-8">
                    <Users className="w-5 h-5 text-primary opacity-50" />
                    <h2 className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.25em] italic">{t('assessments.players_title')}</h2>
                    <div className="h-px flex-1 bg-gradient-to-r from-border/50 to-transparent" />
                </div>

                <div className="flex overflow-x-auto pb-6 gap-6 no-scrollbar snap-x scroll-smooth">
                    {players.map(player => (
                        <Link
                            key={player.id}
                            href={`/assessments/player/${player.id}`}
                            className="flex flex-col items-center gap-4 group min-w-[110px] shrink-0 snap-start transition-all duration-300 hover:-translate-y-2"
                        >
                            <div className="w-16 h-16 rounded-full bg-muted border-4 border-white dark:border-zinc-800 shadow-xl overflow-hidden relative ring-0 group-hover:ring-4 ring-primary/20 transition-all duration-500">
                                {player.photo_url ? (
                                    <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-xl font-black text-muted-foreground opacity-30">
                                        {player.name.charAt(0)}
                                    </div>
                                )}
                            </div>
                            <div className="text-center">
                                <p className="text-[10px] font-black text-foreground group-hover:text-primary transition-colors uppercase tracking-widest">
                                    #{player.number}
                                </p>
                                <p className="text-[9px] font-black text-muted-foreground uppercase tracking-tight opacity-40 line-clamp-1 w-24 italic leading-tight">{player.name}</p>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <SummaryCard
                    title={t('assessments.field_tests')}
                    count={fieldTests.length}
                    icon={Activity}
                    color="from-primary to-blue-600"
                    onClick={() => setModalData({ type: 'field', title: t('assessments.field_tests'), data: fieldTests })}
                />
                <SummaryCard
                    title={t('assessments.strength_tests')}
                    count={strengthTests.length + performanceResults.length}
                    icon={Target}
                    color="from-purple-600 to-indigo-700"
                    onClick={() => setModalData({ type: 'strength', title: t('assessments.strength_tests'), data: [...strengthTests, ...performanceResults] })}
                />
                <SummaryCard
                    title={t('assessments.jump_tests')}
                    count={jumpTests.length}
                    icon={Zap}
                    color="from-emerald-500 to-teal-700"
                    onClick={() => setModalData({ type: 'jump', title: t('assessments.jump_tests'), data: jumpTests })}
                />
                <SummaryCard
                    title={t('assessments.body_comp')}
                    count={bodyComposition.length}
                    icon={TrendingUp}
                    color="from-orange-500 to-amber-700"
                    onClick={() => setModalData({ type: 'body', title: t('assessments.body_comp'), data: bodyComposition })}
                />
                <SummaryCard
                    title={t('assessments.mobility_title')}
                    count={mobilityTests.length}
                    icon={Heart}
                    color="from-pink-500 to-rose-700"
                    onClick={() => setModalData({ type: 'mobility', title: t('assessments.mobility_title'), data: mobilityTests })}
                />

                {(() => {
                    const Wrapper = canAccess('assessments_vald') ? Link : 'div' as any
                    return (
                        <Wrapper
                            href={canAccess('assessments_vald') ? (isValdConfigured ? "/assessments/vald" : "/settings/integrations") : "#"}
                            className={cn(
                                "premium-card p-6 flex flex-col justify-between overflow-hidden relative group transition-all duration-500 hover:-translate-y-2 group shadow-xl",
                                isValdConfigured
                                    ? "bg-gradient-to-br from-indigo-900 via-indigo-800 to-blue-900 border-none text-white ring-4 ring-indigo-500/20"
                                    : "bg-card/40 border-white/10",
                                !canAccess('assessments_vald') && "opacity-75 cursor-not-allowed grayscale"
                            )}
                        >
                            {!hasFeature('assessments_vald') && (
                                <span title="Función solo en Plan Profesional" className="absolute top-3 left-3 z-30">
                                    <Lock className="w-5 h-5 text-amber-500 drop-shadow-md" />
                                </span>
                            )}
                            <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full -mr-12 -mt-12 blur-2xl group-hover:scale-150 transition-transform duration-700" />
                            <div className="flex items-center justify-between mb-2 relative z-10">
                                <div className={cn("p-2 rounded-xl border transition-colors", isValdConfigured ? "bg-white/10 border-white/20 text-white" : "bg-primary/5 border-primary/10 text-primary")}>
                                    <Gauge className="w-5 h-5" />
                                </div>
                                <span className={cn("text-3xl font-black leading-none", isValdConfigured ? "text-white" : "text-foreground")}>{valdTests.length}</span>
                            </div>
                            <div className="relative z-10">
                                <p className={cn("text-[9px] font-black uppercase tracking-widest mb-1", isValdConfigured ? "text-white/80" : "text-muted-foreground opacity-60")}>
                                    {isValdConfigured ? 'VALD HUB' : 'CONFIGURAR VALD'}
                                </p>
                                <p className={cn("text-[10px] font-black uppercase tracking-tight", isValdConfigured ? "text-white opacity-60" : "text-muted-foreground opacity-30 italic leading-none")}>
                                    {isValdConfigured ? 'PERFORMANCE DATA' : 'DynaMo / ForceFrame'}
                                </p>
                            </div>
                        </Wrapper>
                    )
                })()}
            </div>

            {/* Team Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <MetricChart
                    title={t('assessments.chart_speed')}
                    icon={Activity}
                    color="#3b82f6"
                    data={speedChartData}
                    unit="s"
                    mounted={mounted}
                />
                <MetricChart
                    title={t('assessments.chart_strength')}
                    icon={Target}
                    color="#9333ea"
                    data={strengthChartData}
                    unit="kg"
                    mounted={mounted}
                />
                <MetricChart
                    title={t('assessments.chart_jump')}
                    icon={Zap}
                    color="#10b981"
                    data={jumpChartData}
                    unit="cm"
                    mounted={mounted}
                />

                {/* Critical Asymmetries VALD Chart */}
                <div className="premium-card p-10 bg-card/60 backdrop-blur-md lg:col-span-3 border-indigo-500/10 shadow-indigo-500/5 relative overflow-hidden">

                    {!hasFeature('assessments_vald') && (
                        <span title="Función solo en Plan Profesional" className="absolute top-5 right-5 z-40">
                            <Lock className="w-6 h-6 text-amber-500 drop-shadow-md" />
                        </span>
                    )}

                    {!canAccess('assessments_vald') && (
                        <div className="absolute inset-0 z-30 bg-background/50 backdrop-blur-sm flex items-center justify-center p-6">
                            <div className="bg-card p-8 rounded-[2rem] shadow-2xl border border-border/50 flex flex-col items-center max-w-sm text-center">
                                <Lock className="w-12 h-12 text-muted-foreground opacity-50 mb-4" />
                                <h3 className="text-xl font-black uppercase tracking-tight text-foreground">Sincronización VALD</h3>
                                <p className="text-sm font-medium text-muted-foreground mt-3 leading-relaxed">
                                    Mejora al plan <b>Profesional</b> para sincronizar y analizar asimetrías de DynaMo y ForceFrame automáticamente.
                                </p>
                            </div>
                        </div>
                    )}


                    <div className="flex items-center justify-between mb-8 relative z-20">
                        <div className="flex items-center gap-4">
                            <div className="p-2.5 bg-indigo-500/10 rounded-2xl">
                                <ShieldAlert className="w-6 h-6 text-indigo-500 animate-pulse" />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-foreground tracking-tight uppercase tracking-widest">{t('assessments.charts.critical_asymmetries')}</h3>
                                <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 italic tracking-widest mt-0.5">TEAM PERFORMANCE IMBALANCE</p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                                <span className="text-[8px] font-black opacity-40">{'>15%'}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                                <span className="text-[8px] font-black opacity-40">{'10-15%'}</span>
                            </div>
                        </div>
                    </div>

                    <div className="h-80 min-h-[320px]">
                        {mounted ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={valdAsymmetryData} layout="vertical" margin={{ left: 20 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
                                    <XAxis type="number" hide />
                                    <YAxis
                                        dataKey="name"
                                        type="category"
                                        tick={{ fill: 'hsl(var(--foreground))', fontSize: 10, fontWeight: 900 }}
                                        width={100}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        cursor={{ fill: 'transparent' }}
                                        content={({ active, payload, label }) => {
                                            if (active && payload && payload.length) {
                                                const item = payload[0].payload;
                                                return (
                                                    <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl">
                                                        <p className="text-[10px] font-black uppercase text-muted-foreground mb-2 tracking-widest">{label} • {item.test}</p>
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: payload[0].fill }} />
                                                            <p className="text-2xl font-black" style={{ color: payload[0].fill }}>{payload[0].value}%</p>
                                                        </div>
                                                        <p className="text-[8px] font-black uppercase tracking-widest text-muted-foreground opacity-40 mt-1 italic">{Number(payload[0].value) > 15 ? "RIESGO ALTÍSIMO" : "ASIMETRÍA MODERADA"}</p>
                                                    </div>
                                                )
                                            }
                                            return null
                                        }}
                                    />
                                    <Bar
                                        dataKey="asymmetry"
                                        radius={[0, 10, 10, 0]}
                                        barSize={24}
                                    >
                                        {valdAsymmetryData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.asymmetry > 15 ? '#ef4444' : entry.asymmetry > 10 ? '#f59e0b' : '#6366f1'} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="w-full h-full bg-muted/5 animate-pulse rounded-3xl" />
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

function SummaryCard({ title, count, icon: Icon, color, onClick }: any) {
    return (
        <button
            onClick={onClick}
            className={`premium-card p-6 flex flex-col justify-between overflow-hidden relative group transition-all duration-500 hover:-translate-y-2 shadow-xl bg-gradient-to-br ${color} text-white border-none`}
        >
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -mr-12 -mt-12 blur-2xl group-hover:scale-150 transition-transform duration-700" />

            <div className="flex items-center justify-between mb-2 relative z-10">
                <div className="p-2 bg-white/10 rounded-xl border border-white/20 shadow-inner">
                    <Icon className="w-5 h-5" />
                </div>
                <span className="text-3xl font-black leading-none drop-shadow-md">{count}</span>
            </div>

            <div className="relative z-10">
                <p className="text-[9px] font-black uppercase tracking-widest mb-1 opacity-80">{title}</p>
                <p className="text-[10px] font-black uppercase tracking-tight opacity-40 italic leading-none">Último mes</p>
            </div>
        </button>
    )
}

function MetricChart({ title, icon: Icon, color, data, unit, mounted }: any) {
    const { t } = useI18n()
    return (
        <div className="premium-card p-8 flex flex-col bg-card/60 backdrop-blur-md">
            <h3 className="text-[10px] font-black text-muted-foreground mb-8 uppercase tracking-[0.25em] flex items-center gap-3 opacity-40 italic">
                <Icon className="w-4.5 h-4.5" style={{ color }} />
                {title}
            </h3>
            <div className="h-60 min-h-[240px]">
                {mounted ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                            <defs>
                                <linearGradient id={`chartGrad-${title}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={color} stopOpacity={1} />
                                    <stop offset="100%" stopColor={color} stopOpacity={0.6} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
                            <XAxis
                                dataKey="name"
                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10, fontWeight: 800 }}
                                axisLine={false}
                                tickLine={false}
                                dy={10}
                            />
                            <YAxis
                                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 9, fontWeight: 800 }}
                                axisLine={false}
                                tickLine={false}
                            />
                            <Tooltip
                                cursor={{ fill: 'transparent' }}
                                content={({ active, payload, label }) => {
                                    if (active && payload && payload.length) {
                                        return (
                                            <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl">
                                                <p className="text-[10px] font-black uppercase text-muted-foreground mb-1 tracking-widest">{label}</p>
                                                <div className="flex items-center gap-3">
                                                    <div className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: color }} />
                                                    <p className="text-xl font-black" style={{ color }}>{Number(payload[0].value).toFixed(2)} {unit}</p>
                                                </div>
                                            </div>
                                        )
                                    }
                                    return null
                                }}
                            />
                            <Bar
                                dataKey="value"
                                fill={`url(#chartGrad-${title})`}
                                radius={[8, 8, 1, 1]}
                                barSize={32}
                                animationDuration={1500}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="w-full h-full bg-muted/5 animate-pulse rounded-2xl" />
                )}
            </div>
        </div>
    )
}
