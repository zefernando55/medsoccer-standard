'use client'

import { useState, useEffect } from 'react'
import { Plus, ArrowLeft, Trophy, Activity, Calendar, Users, Dumbbell, Trash2, FileText, Printer, Image as ImageIcon, Search, CheckCircle2, ChevronRight, BarChart3, TrendingUp, Sparkles, Filter, Download, X } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import SessionReport from './SessionReport'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Legend,
    Area,
    ComposedChart,
    AreaChart,
    LineChart,
    Line
} from 'recharts'
import { usePermissions } from '@/hooks/usePermissions'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import { cn } from '@/lib/utils'

interface SessionsPageClientProps {
    sessions: any[]
    players: any[]
    activeInjuries: any[]
    exercises: any[]
    staff: any[]
    canManage: boolean
    wellness?: any[]
}

export default function SessionsPageClient({
    sessions,
    players,
    activeInjuries,
    exercises,
    staff,
    canManage,
    wellness = []
}: SessionsPageClientProps) {
    const { language, t } = useI18n()
    const { can } = usePermissions()
    const { organization, loading: orgLoading } = useCurrentOrganization()
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    const canCreate = can('sessions_readaptation', 'create') || can('sessions_prevention', 'create')

    const [filter, setFilter] = useState('all') // 'all', 'readaptation', 'prevention'
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
    const [previewSession, setPreviewSession] = useState<any>(null)
    const [previewExternalLoad, setPreviewExternalLoad] = useState<any>(null)
    const [sessionToDelete, setSessionToDelete] = useState<any>(null)
    const [isDeleting, setIsDeleting] = useState(false)
    const [externalLoadList, setExternalLoadList] = useState<any[]>([])
    const [gpsMaxValues, setGpsMaxValues] = useState<Record<string, any>>({})
    const [searchTerm, setSearchTerm] = useState('')

    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        const fetchAllData = async () => {
            if (!organization?.id) return
            const { data: loadData } = await supabase
                .from('external_load')
                .select(`
                    id, player_id, date, session_id, session_label, 
                    total_distance, player_load, total_distance_min, 
                    hsr_total, accelerations, decelerations, hmld, red_zone
                `)
                .eq('organization_id', organization.id)
                .order('date', { ascending: false })
                .limit(1000)
            setExternalLoadList(loadData || [])

            const { data: maxData } = await supabase
                .from('external_load')
                .select('*')
                .eq('organization_id', organization.id)
                .eq('session_type', 'match')

            if (maxData) {
                const maxes: Record<string, any> = {}
                maxData.forEach(row => {
                    if (!maxes[row.player_id]) maxes[row.player_id] = {}
                    const metrics = ['total_distance', 'player_load', 'total_distance_min', 'hsr_total', 'accelerations', 'decelerations', 'hmld', 'red_zone']
                    metrics.forEach(m => {
                        const val = Number(row[m]) || 0
                        maxes[row.player_id][m] = Math.max(maxes[row.player_id][m] || 0, val)
                    })
                })
                setGpsMaxValues(maxes)
            }
        }
        if (!orgLoading && organization?.id) {
            fetchAllData()
        }
    }, [organization?.id, orgLoading, supabase])

    useEffect(() => {
        const fetchExternalLoadForPreview = async () => {
            if (!previewSession) return
            if (!organization?.id) return
            const { data } = await supabase
                .from('external_load')
                .select('*')
                .eq('session_id', previewSession.id)
                .eq('organization_id', organization.id)
                .single()
            setPreviewExternalLoad(data)
        }
        fetchExternalLoadForPreview()
    }, [previewSession, supabase])

    const handleDelete = async (session: any) => {
        if (!session) return
        setIsDeleting(true)
        try {
            const { error } = await supabase
                .from('performance_sessions')
                .delete()
                .eq('id', session.id)
            if (error) throw error
            router.refresh()
            setSessionToDelete(null)
        } catch (err) {
            console.error(err)
            alert(t('common.error'))
        } finally {
            setIsDeleting(false)
        }
    }

    const filteredSessions = sessions.filter(s => {
        const typeMatch = filter === 'all' ? true : s.session_type === filter
        const playerMatch = selectedPlayerId ? s.player_id === selectedPlayerId : true
        return typeMatch && playerMatch
    })

    const filteredPlayers = players.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase())
    )

    // Analytics: Objectives distribution
    const objectivesData = (() => {
        const counts: Record<string, number> = {}
        sessions.filter(s => s.session_type === 'prevention').forEach(s => {
            const obj = s.objective || 'General'
            counts[obj] = (counts[obj] || 0) + 1
        })
        return Object.entries(counts).map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value).slice(0, 5)
    })()

    // Analytics: Attendance last 7 days
    const attendanceData = (() => {
        const days = 7
        const data = []
        for (let i = days; i >= 0; i--) {
            const date = new Date()
            date.setDate(date.getDate() - i)
            const dateStr = date.toISOString().split('T')[0]
            const count = sessions.filter(s => (s.session_date?.substring(0, 10) || '') === dateStr).length
            data.push({
                name: date.toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { weekday: 'short', day: 'numeric', month: 'numeric' }),
                count
            })
        }
        return data
    })()

    // Analytics: Gym volume (Estimated weight from exercises)
    const gymVolumeData = (() => {
        const data: Record<string, number> = {}
        const days = 7
        for (let i = days; i >= 0; i--) {
            const date = new Date()
            date.setDate(date.getDate() - i)
            const dateStr = date.toISOString().split('T')[0]
            data[dateStr] = 0 // Initialize
        }

        sessions.forEach(s => {
            const date = s.session_date?.substring(0, 10) || ''
            if (data[date] !== undefined) {
                try {
                    const exercises = typeof s.exercises === 'string' ? JSON.parse(s.exercises) : (s.exercises || [])
                    let vol = 0
                    exercises.forEach((ex: any) => {
                        vol += (Number(ex.sets) || 0) * (Number(ex.reps) || 0) * (Number(ex.kg) || Number(ex.weight) || 0)
                    })
                    data[date] += vol
                } catch (e) { }
            }
        })
        return Object.entries(data).sort((a, b) => a[0].localeCompare(b[0])).map(([date, vol]) => ({
            name: new Date(date).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { weekday: 'short', day: 'numeric', month: 'numeric' }),
            vol: Math.round(vol)
        }))
    })()

    // Analytics: Gym volume Stats (Prevention Avg Load)
    const gymVolumeStats = (() => {
        const now = new Date()
        const oneWeekAgo = new Date(now)
        oneWeekAgo.setDate(now.getDate() - 7)
        const twoWeeksAgo = new Date(now)
        twoWeeksAgo.setDate(now.getDate() - 14)

        let thisWeekVol = 0
        let lastWeekVol = 0

        sessions.filter((s: any) => s.session_type === 'prevention').forEach((s: any) => {
            const date = new Date(s.session_date)
            try {
                const exercises = typeof s.exercises === 'string' ? JSON.parse(s.exercises) : (s.exercises || [])
                let vol = 0
                exercises.forEach((ex: any) => {
                    vol += (Number(ex.sets) || 0) * (Number(ex.reps) || 0) * (Number(ex.kg) || Number(ex.weight) || 0)
                })
                if (date >= oneWeekAgo) {
                    thisWeekVol += vol
                } else if (date >= twoWeeksAgo && date < oneWeekAgo) {
                    lastWeekVol += vol
                }
            } catch (e) { }
        })

        const sessionsThisWeek = sessions.filter((s: any) => s.session_type === 'prevention' && new Date(s.session_date) >= oneWeekAgo).length || 1
        const sessionsLastWeek = sessions.filter((s: any) => s.session_type === 'prevention' && new Date(s.session_date) >= twoWeeksAgo && new Date(s.session_date) < oneWeekAgo).length || 1

        const avgThis = Math.round(thisWeekVol / sessionsThisWeek)
        const avgLast = Math.round(lastWeekVol / sessionsLastWeek)

        const variation = avgLast === 0 ? 0 : Math.round(((avgThis - avgLast) / avgLast) * 100)
        return { avgKg: avgThis, variation }
    })()

    const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

    const sessionStats = {
        total: sessions.length,
        readaptation: sessions.filter((s: any) => s.session_type === 'readaptation').length,
        prevention: sessions.filter((s: any) => s.session_type === 'prevention').length,
        avgRPE: (sessions.reduce((acc: number, s: any) => acc + (Number(s.rpe) || 0), 0) / (sessions.length || 1)).toFixed(1)
    }

    const attendancePercent = (() => {
        const last30Days = new Date()
        last30Days.setDate(last30Days.getDate() - 30)
        const recentSessions = sessions.filter((s: any) => new Date(s.session_date) >= last30Days)
        const distinctDates = new Set(recentSessions.map((s: any) => s.session_date)).size
        const possibleSessions = distinctDates * (players?.length || 1)
        if (possibleSessions === 0) return 0
        return Math.min(100, Math.round((recentSessions.length / possibleSessions) * 100))
    })()

    const attendanceColor = attendancePercent > 80 ? 'success' : attendancePercent >= 65 ? 'warning' : 'danger'

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-6 glass p-8 rounded-[2.5rem] shadow-xl border-white/20 dark:border-white/5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />

                <div className="relative z-10">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-xl">
                            <Dumbbell className="text-primary w-6 h-6" />
                        </div>
                        <h1 className="text-3xl font-black text-foreground tracking-tight">{t('sessions.title')}</h1>
                    </div>
                    <p className="text-muted-foreground text-sm font-medium mt-1 ml-11 opacity-80">
                        {t('sessions.subtitle')}
                    </p>
                </div>

                {canCreate && (
                    <div className="relative z-10 flex gap-4">
                        <Link
                            href="/sessions/new?type=prevention"
                            className="inline-flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl transition-all shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-widest"
                        >
                            <Activity className="w-4 h-4" />
                            {t('sessions.filter_prevention')}
                        </Link>
                        <Link
                            href="/sessions/new?type=readaptation"
                            className="inline-flex items-center gap-2 px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl transition-all shadow-lg shadow-orange-500/20 hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-widest"
                        >
                            <Trophy className="w-4 h-4" />
                            {t('sessions.filter_readaptation')}
                        </Link>
                    </div>
                )}
            </div>

            {/* Indicators Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <KPIStatCard title={t('sessions.filter_readaptation')} value={sessionStats.readaptation} icon={Activity} color="orange" />
                <KPIStatCard title={t('sessions.filter_prevention')} value={sessionStats.prevention} icon={Activity} color="primary" />
                <KPIStatCard title={t('sessions.indicators.attendance' as any)} value={`${attendancePercent}%`} icon={Users} color={attendanceColor} />
                <KPIStatCard
                    title={t('sessions.indicators.load_avg' as any)}
                    value={
                        <div className="flex items-baseline gap-1">
                            {gymVolumeStats.avgKg}
                            <span className="text-xl font-bold tracking-normal opacity-50">kg</span>
                        </div>
                    }
                    secondaryValue={
                        <span className={gymVolumeStats.variation >= 0 ? 'text-emerald-500' : 'text-red-500'}>
                            {gymVolumeStats.variation >= 0 ? '+' : ''}{gymVolumeStats.variation}% vs sem anterior
                        </span>
                    }
                    icon={Dumbbell}
                    color="primary"
                />
            </div>

            {/* Analytics Dashboard Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Prevention Objectives Pie */}
                <div className="premium-card p-6 bg-card/60 backdrop-blur-md flex flex-col">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-2.5 bg-blue-500/10 rounded-2xl">
                            <Trophy className="w-5 h-5 text-blue-500" />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-foreground tracking-tight uppercase tracking-widest leading-none truncate whitespace-nowrap">{t('sessions.charts.objectives' as any)}</h3>
                            <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 italic tracking-widest mt-0.5">{t('sessions.filter_prevention').toUpperCase()}</p>
                        </div>
                    </div>
                    <div className="flex-1 h-48 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={objectivesData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={50}
                                    outerRadius={75}
                                    paddingAngle={8}
                                    dataKey="value"
                                    stroke="none"
                                >
                                    {objectivesData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} className="hover:opacity-80 transition-opacity" />
                                    ))}
                                </Pie>
                                <Tooltip
                                    content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                            return (
                                                <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl">
                                                    <p className="text-[10px] font-black uppercase text-muted-foreground mb-1 tracking-widest">{payload[0].name}</p>
                                                    <p className="text-xl font-black" style={{ color: payload[0].payload.fill }}>{payload[0].value} {t('sessions.label' as any)}</p>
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
                                    formatter={(value) => <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-60 px-2">{value}</span>}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Training Attendance Bar */}
                <div className="premium-card p-6 bg-card/60 backdrop-blur-md flex flex-col">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-2.5 bg-emerald-500/10 rounded-2xl">
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-foreground tracking-tight uppercase tracking-widest leading-none truncate whitespace-nowrap">{t('sessions.charts.attendance' as any)}</h3>
                            <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 italic tracking-widest mt-0.5">{t('common.date').toUpperCase()}</p>
                        </div>
                    </div>
                    <div className="flex-1 h-48 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={attendanceData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="attGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#10b981" stopOpacity={1} />
                                        <stop offset="100%" stopColor="#10b981" stopOpacity={0.6} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 8, fill: 'hsl(var(--muted-foreground))', fontWeight: 900 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 8, fill: 'hsl(var(--muted-foreground))', fontWeight: 900 }} />
                                <Tooltip
                                    cursor={{ fill: 'transparent' }}
                                    content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                            return (
                                                <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl">
                                                    <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">{payload[0].payload.name}</p>
                                                    <p className="text-xl font-black text-emerald-500">{payload[0].value} {t('sessions.label' as any)}</p>
                                                </div>
                                            )
                                        }
                                        return null
                                    }}
                                />
                                <Area type="monotone" dataKey="count" fill="#10b98120" stroke="none" />
                                <Bar dataKey="count" fill="url(#attGrad)" radius={[8, 8, 2, 2]} barSize={32} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Gym Volume Area Chart */}
                <div className="premium-card p-6 bg-card/60 backdrop-blur-md flex flex-col">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-2.5 bg-primary/10 rounded-2xl">
                            <Activity className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-foreground tracking-tight uppercase tracking-widest leading-none truncate whitespace-nowrap">{t('sessions.charts.gym_load' as any)}</h3>
                            <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 italic tracking-widest mt-0.5">{t('sessions.gym_volume').toUpperCase()}</p>
                        </div>
                    </div>
                    <div className="flex-1 h-48 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChartWrapper data={gymVolumeData} color="#3b82f6" language={language} />
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Player Quick Filter */}
            <div className="premium-card p-4 overflow-hidden flex flex-col bg-card/60 backdrop-blur-md">
                <div className="flex items-center gap-2 mb-4 px-2">
                    <Search className="w-3.5 h-3.5 text-primary/50" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600 dark:text-zinc-400">{t('players.filter_by_player')}</span>
                </div>
                <div className="flex overflow-x-auto no-scrollbar gap-3 px-1 pb-4">
                    <button
                        onClick={() => setSelectedPlayerId(null)}
                        className={cn(
                            "flex flex-col items-center justify-center gap-2 p-4 rounded-2xl transition-all duration-300 border-2 min-w-[100px] shrink-0",
                            !selectedPlayerId ? "bg-primary/5 border-primary shadow-lg" : "bg-transparent border-transparent hover:bg-muted/40"
                        )}
                    >
                        <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary/40 shrink-0">
                            <Activity className="w-7 h-7" />
                        </div>
                        <span className="text-xs font-black uppercase tracking-tight">{t('common.all')}</span>
                    </button>
                    {(players || []).map(player => (
                        <button
                            key={player.id}
                            onClick={() => setSelectedPlayerId(player.id = selectedPlayerId ? null : player.id)}
                            className={cn(
                                "flex flex-col items-center justify-center gap-2 p-4 rounded-2xl transition-all duration-300 border-2 min-w-[100px] shrink-0",
                                selectedPlayerId === player.id ? "bg-primary/5 border-primary shadow-lg" : "bg-transparent border-transparent hover:bg-muted/40"
                            )}
                        >
                            <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-white dark:border-zinc-800 shadow-sm relative shrink-0">
                                {player.photo_url ? (
                                    <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full bg-muted flex items-center justify-center text-primary/40 font-black text-sm">{(player.name || 'U').charAt(0)}</div>
                                )}
                            </div>
                            <span className="text-xs font-black uppercase tracking-tight w-full text-center truncate">{(player.name || 'User').split(' ')[0]}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Sessions Feed */}
            <div className="space-y-8">
                {/* Tabs Filter */}
                <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-xl border border-white/5">
                        <button
                            onClick={() => setFilter('all')}
                            className={cn(
                                "px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all",
                                filter === 'all' ? "bg-white dark:bg-zinc-800 text-primary shadow-sm" : "text-muted-foreground hover:text-foreground opacity-60"
                            )}
                        >
                            {t('sessions.filter_all')}
                        </button>
                        <button
                            onClick={() => setFilter('prevention')}
                            className={cn(
                                "px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all",
                                filter === 'prevention' ? "bg-primary text-white shadow-sm" : "text-muted-foreground hover:text-foreground opacity-60"
                            )}
                        >
                            {t('sessions.filter_prevention')}
                        </button>
                        <button
                            onClick={() => setFilter('readaptation')}
                            className={cn(
                                "px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all",
                                filter === 'readaptation' ? "bg-orange-500 text-white shadow-sm" : "text-muted-foreground hover:text-foreground opacity-60"
                            )}
                        >
                            {t('sessions.filter_readaptation')}
                        </button>
                    </div>
                </div>

                <div className="flex flex-col gap-3">
                    {filteredSessions.length === 0 ? (
                        <div className="py-20 flex flex-col items-center justify-center opacity-40 border-2 border-dashed border-muted rounded-3xl">
                            <Dumbbell className="w-12 h-12 mb-4 opacity-10" />
                            <p className="text-lg font-bold uppercase tracking-widest">{t('sessions.no_sessions' as any)}</p>
                            <p className="text-[10px] font-bold uppercase tracking-wider mt-1">{t('sessions.try_another_filter' as any)}</p>
                        </div>
                    ) : (
                        filteredSessions.map(session => {
                            const typeSessions = sessions.filter(s => s.session_type === session.session_type).sort((a, b) => new Date(a.session_date).getTime() - new Date(b.session_date).getTime());
                            const sessionNumber = typeSessions.findIndex((s: any) => s.id === session.id) + 1;

                            return (
                                <SessionRow
                                    key={session.id}
                                    session={session}
                                    sessionNumber={sessionNumber}
                                    t={t}
                                    language={language}
                                    onPreview={(e: any) => { e.stopPropagation(); setPreviewSession(session); }}
                                    onDeleteRequest={(e: any) => { e.stopPropagation(); setSessionToDelete(session); }}
                                    externalLoadPreview={externalLoadList.find((e: any) => e.session_id === session.id)}
                                    maxValues={gpsMaxValues[session.player_id] || {}}
                                    onClickSession={() => router.push(`/sessions/${session.id}`)}
                                    wellnessLogs={wellness}
                                />
                            );
                        })
                    )}
                </div>
            </div>

            {/* MODALS */}
            {previewSession && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/70 backdrop-blur-xl animate-in fade-in duration-500" onClick={() => setPreviewSession(null)} />
                    <div className="relative w-full max-w-7xl max-h-[90vh] bg-zinc-100 dark:bg-zinc-950 rounded-[3rem] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in slide-in-from-bottom-12 duration-500">
                        <div className="p-10 border-b border-border/50 flex items-center justify-between bg-white/50 dark:bg-zinc-900/50 backdrop-blur-xl sticky top-0 z-20">
                            <div className="flex items-center gap-6">
                                <div className={cn("p-4 rounded-3xl shadow-2xl", previewSession.type === 'prevention' ? "bg-emerald-500 text-white" : "bg-primary text-white")}>
                                    <FileText className="w-7 h-7" />
                                </div>
                                <div>
                                    <h2 className="text-3xl font-black uppercase tracking-tight text-foreground flex items-center gap-4">
                                        {previewSession.session_type === 'prevention' ? t('sessions.prevention_report' as any) : t('sessions.readaptation_report' as any)}
                                        <span className="text-sm bg-muted px-4 py-1.5 rounded-full text-muted-foreground opacity-60 font-black italic">ID: {previewSession.id.substring(0, 8).toUpperCase()}</span>
                                    </h2>
                                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mt-1 opacity-60 italic">{new Date(previewSession.session_date).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={async () => {
                                        const report = document.getElementById('session-report')
                                        if (report) {
                                            const canvas = await html2canvas(report, { scale: 2, useCORS: true, backgroundColor: '#ffffff' })
                                            const imgData = canvas.toDataURL('image/png')
                                            const pdf = new jsPDF('p', 'mm', 'a4')
                                            const pdfWidth = pdf.internal.pageSize.getWidth()
                                            const pdfHeight = (canvas.height * pdfWidth) / canvas.width
                                            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)
                                            pdf.save(`${previewSession.player?.name || 'Session'}_Report.pdf`)
                                        }
                                    }}
                                    className="flex items-center gap-2 bg-foreground text-background px-8 py-3.5 rounded-2xl transition-all hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-widest shadow-xl"
                                >
                                    <Download className="w-5 h-5" />
                                    {t('common.download_pdf')}
                                </button>
                                <button onClick={() => setPreviewSession(null)} className="w-14 h-14 flex items-center justify-center hover:bg-muted text-muted-foreground rounded-2xl transition-all hover:rotate-90">
                                    <X className="w-7 h-7" />
                                </button>
                            </div>
                        </div>
                        <div className="overflow-y-auto flex-1 custom-scrollbar bg-slate-50 dark:bg-transparent">
                            <div id="session-report" className="relative">
                                <SessionReport
                                    type={previewSession.type}
                                    session={previewSession}
                                    player={previewSession.player}
                                    injury={previewSession.injury}
                                    staff={staff}
                                    externalLoad={previewExternalLoad}
                                    gymExercises={[]}
                                    fieldExercises={[]}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {sessionToDelete && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-fade-in" onClick={() => setSessionToDelete(null)} />
                    <div className="relative bg-card rounded-[2.5rem] p-12 max-w-sm w-full shadow-2xl animate-in zoom-in duration-300 text-center border border-white/10">
                        <div className="w-20 h-20 bg-rose-500/10 text-rose-500 rounded-3xl flex items-center justify-center mx-auto mb-8 animate-bounce">
                            <Trash2 size={40} />
                        </div>
                        <h3 className="text-2xl font-black text-foreground mb-4 uppercase tracking-tight">{t('common.confirm_delete')}</h3>
                        <p className="text-sm text-muted-foreground mb-10 font-medium leading-relaxed italic opacity-60">{t('sessions.delete_warning' as any)}</p>
                        <div className="flex flex-col gap-3">
                            <button
                                onClick={() => handleDelete(sessionToDelete)}
                                disabled={isDeleting}
                                className="w-full bg-rose-500 hover:bg-rose-600 text-white font-black h-14 rounded-2xl transition-all disabled:opacity-50 uppercase text-xs tracking-[0.2em] shadow-lg shadow-rose-500/20"
                            >
                                {isDeleting ? t('common.deleting' as any) : t('common.delete')}
                            </button>
                            <button
                                onClick={() => setSessionToDelete(null)}
                                className="w-full h-14 rounded-2xl font-black text-muted-foreground hover:bg-muted transition-all uppercase text-xs tracking-widest"
                            >
                                {t('common.cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

function KPIStatCard({ title, value, secondaryValue, icon: Icon, color, isActive, onClick }: any) {
    const colorStyles = {
        primary: { bg: 'bg-primary/10', text: 'text-primary', value: 'text-primary' },
        orange: { bg: 'bg-orange-500/10', text: 'text-orange-500', value: 'text-orange-500' },
        success: { bg: 'bg-emerald-500/10', text: 'text-emerald-500', value: 'text-emerald-600 dark:text-emerald-400' },
        danger: { bg: 'bg-red-500/10', text: 'text-red-500', value: 'text-red-600 dark:text-red-400' },
        warning: { bg: 'bg-amber-500/10', text: 'text-amber-500', value: 'text-amber-600 dark:text-amber-400' },
    }
    const styles = colorStyles[color as keyof typeof colorStyles] || colorStyles.primary

    return (
        <div
            onClick={onClick}
            className={`premium-card p-5 relative overflow-hidden group transition-all duration-300 border-zinc-200 dark:border-white/5 ${onClick ? 'cursor-pointer' : ''} ${isActive ? 'ring-2 ring-primary border-primary/40' : 'hover:-translate-y-1'}`}
        >
            <div className={`absolute top-0 right-0 w-28 h-28 ${styles.bg} rounded-full -mr-14 -mt-14 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700`} />

            <div className="flex justify-between items-start relative z-10">
                <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-zinc-700 dark:text-zinc-400 uppercase tracking-[0.15em] mb-2 truncate">{title}</p>
                    <div className={`text-4xl lg:text-5xl 2xl:text-6xl font-black tracking-tighter ${styles.value} transition-transform duration-300 group-hover:scale-105 origin-left`}>
                        {value}
                    </div>
                    {secondaryValue && (
                        <p className="text-[9px] font-black text-muted-foreground/30 mt-2 uppercase tracking-widest line-clamp-1">{secondaryValue}</p>
                    )}
                </div>
                <div className={`p-3 rounded-xl ${styles.bg} ${styles.text} shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-all duration-500 shrink-0`}>
                    <Icon className="h-5 w-5" />
                </div>
            </div>
            {isActive && <div className="absolute bottom-0 left-0 h-1 bg-primary w-full" />}
        </div>
    )
}

function SessionRow({ session, sessionNumber, t, language, onPreview, onDeleteRequest, externalLoadPreview, maxValues, onClickSession, wellnessLogs = [] }: any) {
    const isPrevention = session.session_type === 'prevention'
    const exercises = typeof session.exercises === 'string' ? JSON.parse(session.exercises) : (session.exercises || [])

    // Wellness logic for the player of this session
    const todayWellness = Array.isArray(wellnessLogs) ? wellnessLogs.find(w => w.player_id === session.player_id) : null
    let wellnessScore = null
    let wellnessColorClass = 'bg-slate-100/50 text-slate-400'

    if (todayWellness) {
        const sleep = todayWellness.sleep_quality || 3
        const stress = 6 - (todayWellness.stress_level || 3)
        const fatigue = 6 - (todayWellness.fatigue_level || 3)
        const pain = 6 - (todayWellness.pain_level || 3)
        const mood = todayWellness.mood_level || 3
        const avg = (sleep + stress + fatigue + pain + mood) / 5
        wellnessScore = avg.toFixed(1)

        if (avg >= 4) wellnessColorClass = 'bg-emerald-500/20 text-emerald-600 border-emerald-500/30 shadow-emerald-500/5'
        else if (avg >= 3) wellnessColorClass = 'bg-amber-500/20 text-amber-600 border-amber-500/30 shadow-amber-500/5'
        else wellnessColorClass = 'bg-rose-500/20 text-rose-600 border-rose-500/30 shadow-rose-500/5'
    }

    let vol = 0
    exercises.forEach((ex: any) => {
        vol += (Number(ex.sets) || 0) * (Number(ex.reps) || 0) * (Number(ex.kg) || Number(ex.weight) || 0)
    })

    const rpe = session.rpe || '-';
    const duration = session.duration || '-';

    // Add time manually since session_time exists
    const timeFormatted = session.session_time && typeof session.session_time === 'string' ? session.session_time.substring(0, 5) : '';

    const getPerc = (val: number, max: number) => Math.min(100, Math.round((Number(val) / (Number(max) || 1)) * 100)) || 0;

    // Setup for the Metrics Pills
    const metrics = externalLoadPreview ? [
        { label: 'DIST.', val: getPerc(externalLoadPreview.total_distance, maxValues?.total_distance) },
        { label: 'P. LOAD', val: getPerc(externalLoadPreview.player_load, maxValues?.player_load) },
        { label: 'INTENS.', val: getPerc(externalLoadPreview.total_distance_min, maxValues?.total_distance_min) },
        { label: 'HSR', val: getPerc(externalLoadPreview.hsr_total, maxValues?.hsr_total) },
        { label: 'NEURO', val: getPerc((externalLoadPreview.accelerations || 0) + (externalLoadPreview.decelerations || 0), (maxValues?.accelerations || 0) + (maxValues?.decelerations || 0)) },
        { label: 'RZ', val: getPerc(externalLoadPreview.red_zone, maxValues?.red_zone) }
    ] : [];


    return (
        <div
            onClick={onClickSession}
            className="premium-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between group bg-card hover:bg-muted/30 transition-all border-white/10 dark:border-white/5 rounded-2xl shadow-sm hover:shadow-md cursor-pointer gap-6"
        >
            <div className="flex items-center gap-6 flex-1">
                {/* Status Indicator */}
                <div className={cn(
                    "w-1.5 h-14 rounded-full shrink-0",
                    isPrevention ? "bg-primary" : "bg-orange-500"
                )} />

                {/* Player Photo with Wellness Indicator */}
                <div className="relative group/wellness-row shrink-0 pr-1">
                    <div className="w-14 h-14 rounded-full border-2 border-border overflow-hidden relative shadow-sm">
                        {session.player?.photo_url ? (
                            <img src={session.player.photo_url} alt={session.player.name} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full bg-muted flex items-center justify-center font-bold text-muted-foreground text-base">{(session.player?.name || 'U').charAt(0)}</div>
                        )}
                    </div>

                    {/* Wellness Score Badge */}
                    {todayWellness ? (
                        <div className={cn(
                            "absolute -top-1 -left-1 w-7 h-7 rounded-lg flex items-center justify-center text-[9px] font-black border backdrop-blur-md shadow-lg transition-transform group-hover/wellness-row:scale-110 z-10",
                            wellnessColorClass
                        )}>
                            {wellnessScore}
                        </div>
                    ) : (
                        <div className="absolute -top-1 -left-1 w-7 h-7 rounded-lg flex items-center justify-center bg-muted/40 border border-border/50 text-muted-foreground/30 text-[9px] font-bold z-10">
                            ?
                        </div>
                    )}

                    {/* Tooltip Content */}
                    {todayWellness && (
                        <div className="absolute left-0 bottom-full mb-3 w-56 bg-zinc-900/95 backdrop-blur-xl border border-white/10 shadow-2xl rounded-[2rem] p-4 text-[10px] opacity-0 group-hover/wellness-row:opacity-100 transition-all z-[100] pointer-events-none scale-95 group-hover/wellness-row:scale-100 origin-bottom-left duration-200">
                            <h4 className="font-black text-white mb-3 border-b border-white/5 pb-2 flex items-center gap-2 uppercase tracking-widest text-[8px]">
                                <Activity className="w-3 h-3 text-primary" />
                                Wellness
                            </h4>
                            <div className="space-y-2.5">
                                {[
                                    { label: t('players.card.sleep'), value: todayWellness.sleep_quality },
                                    { label: t('players.card.stress'), value: todayWellness.stress_level },
                                    { label: t('players.card.fatigue'), value: todayWellness.fatigue_level },
                                    { label: t('players.card.pain'), value: todayWellness.pain_level },
                                    { label: 'Humor', value: todayWellness.mood_level || 3 }
                                ].map((stat) => (
                                    <div key={stat.label} className="flex flex-col gap-1">
                                        <div className="flex justify-between items-center">
                                            <span className="text-white/40 font-black uppercase tracking-tighter text-[7.5px]">{stat.label}</span>
                                            <span className="font-black text-[7.5px] text-white">{stat.value}/5</span>
                                        </div>
                                        <div className="w-full h-0.5 bg-white/10 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-500 ${stat.label === 'Sueño' || stat.label === 'Humor' || stat.label === 'Ánimo'
                                                    ? (stat.value >= 4 ? 'bg-emerald-500' : stat.value >= 3 ? 'bg-amber-500' : 'bg-rose-500')
                                                    : (stat.value <= 2 ? 'bg-emerald-500' : stat.value <= 3 ? 'bg-amber-500' : 'bg-rose-500')
                                                    }`}
                                                style={{ width: `${(stat.value / 5) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Session Info */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                        <span className="font-black text-lg text-foreground tracking-tight">{(session.player?.name || 'Unknown').split(' ')[0]}</span>
                        <span className="text-xs text-muted-foreground font-bold opacity-60">#{session.player?.number}</span>
                        <span className="text-xs font-black text-zinc-700 dark:text-zinc-400 uppercase tracking-widest ml-auto md:ml-4 flex items-center gap-1">
                            {new Date(session.session_date).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { day: '2-digit', month: 'short' }).toUpperCase()}
                            {timeFormatted && <span className="opacity-60">{timeFormatted}</span>}
                        </span>
                        {!isPrevention && sessionNumber && (
                            <span className="text-[10px] font-black uppercase text-orange-500 bg-orange-500/10 px-2 py-1 rounded-md tracking-wider">
                                #{sessionNumber}
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-4 mt-1">
                        <div className={cn(
                            "px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest shadow-sm",
                            isPrevention ? "bg-primary/10 text-primary border border-primary/20" : "bg-orange-500/10 text-orange-500 border border-orange-500/20"
                        )}>
                            {isPrevention ? t('sessions.filter_prevention') : t('sessions.filter_readaptation')}
                        </div>
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 font-medium truncate italic opacity-90">{session.objective || 'General'}</p>
                    </div>
                </div>
            </div>

            {/* Metrics & Actions */}
            <div className="flex flex-wrap md:flex-nowrap items-center gap-2 md:gap-4 md:ml-6 ml-14">
                {!isPrevention && externalLoadPreview && metrics.filter(m => m.val > 0).length > 0 && (
                    <div className="flex items-center gap-2 mr-2 border-r border-border pr-4">
                        {metrics.filter(m => m.val > 0).map((m, i) => (
                            <div key={i} className="flex flex-col items-center justify-center px-3 py-1 bg-white dark:bg-zinc-900 border border-emerald-500/20 rounded-full min-w-[3.5rem] shrink-0">
                                <span className="text-[7px] font-black uppercase tracking-widest text-emerald-500/70">{m.label}</span>
                                <span className="text-[10px] font-black text-emerald-500">{m.val}%</span>
                            </div>
                        ))}
                    </div>
                )}

                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-tighter text-blue-500 bg-blue-500/10 px-2 py-1 rounded-lg border border-blue-500/20 shrink-0 flex items-center gap-1.5">
                        <Activity className="w-3 h-3" />
                        {duration} min
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-tighter text-foreground bg-muted px-2 py-1 rounded-lg border border-border shrink-0">
                        RPE {rpe}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-tighter text-purple-500 bg-purple-500/10 px-2 py-1 rounded-lg border border-purple-500/20 shrink-0 flex items-center gap-1.5">
                        <Dumbbell className="w-3 h-3" />
                        {vol} kg
                    </span>
                </div>

                <div className="hidden md:flex items-center gap-4 text-[10px] font-bold text-muted-foreground/60 uppercase tracking-tighter ml-2 mr-4 shrink-0">
                    <span>{exercises.length} {t('sessions.exercises_count' as any)}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <button
                        onClick={onPreview}
                        className="p-2.5 bg-muted/50 hover:bg-primary hover:text-white text-muted-foreground rounded-xl transition-all"
                        title={t('sessions.report')}
                    >
                        <FileText className="w-4 h-4" />
                    </button>
                    <button
                        onClick={onDeleteRequest}
                        className="p-2.5 bg-muted/50 hover:bg-rose-500 hover:text-white text-muted-foreground rounded-xl transition-all"
                        title={t('common.delete')}
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    )
}

function AreaChartWrapper({ data, color, language }: any) {
    const { t } = useI18n()

    return (
        <LineChart data={data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 8, fill: 'hsl(var(--muted-foreground))', fontWeight: 900 }} dy={10} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 8, fill: 'hsl(var(--muted-foreground))', fontWeight: 900 }} />
            <Tooltip
                cursor={{ stroke: color, strokeWidth: 1, strokeDasharray: '5 5' }}
                content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                        return (
                            <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl">
                                <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">{payload[0].payload.name}</p>
                                <p className="text-xl font-black" style={{ color }}>{payload[0].value} kg</p>
                                <p className="text-[8px] font-black uppercase tracking-widest text-muted-foreground opacity-40 mt-1 italic">{t('sessions.gym_workload' as any)}</p>
                            </div>
                        )
                    }
                    return null
                }}
            />
            <Line type="monotone" dataKey="vol" stroke={color} strokeWidth={4} dot={{ strokeWidth: 2, r: 4, fill: '#fff' }} activeDot={{ r: 6, strokeWidth: 2 }} animationDuration={2000} />
        </LineChart>
    )
}
