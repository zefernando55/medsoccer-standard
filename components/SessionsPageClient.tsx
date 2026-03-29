'use client'

import { useState, useEffect, useMemo } from 'react'
import { Plus, ArrowLeft, Trophy, Activity, Calendar, Users, Dumbbell, Trash2, FileText, Printer, Image as ImageIcon, Search, CheckCircle2, ChevronRight, BarChart3, TrendingUp, Sparkles, Filter, Download, X } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import SessionReport from './SessionReport'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

// Dynamic imports for heavy forms — loaded on demand, not on page load
const ReadaptationSessionForm = dynamic(() => import('@/components/ReadaptationSessionForm'), {
    ssr: false,
    loading: () => <div className="flex items-center justify-center p-20"><div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" /></div>
})
const SessionForm = dynamic(() => import('@/components/SessionForm'), {
    ssr: false,
    loading: () => <div className="flex items-center justify-center p-20"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>
})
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
    externalLoadProps?: any[]
    maxLoadDataProps?: any[]
}

const AreaChartWrapper = ({ data, color, language }: any) => (
    <AreaChart data={data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
        <defs>
            <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.4} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 8, fill: 'hsl(var(--muted-foreground))', fontWeight: 900 }} dy={10} />
        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 8, fill: 'hsl(var(--muted-foreground))', fontWeight: 900 }} />
        <Tooltip
            cursor={{ stroke: color, strokeWidth: 2, strokeDasharray: '5 5' }}
            content={({ active, payload }) => {
                if (active && payload && payload.length) {
                    return (
                        <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-4 rounded-[1.5rem] shadow-2xl">
                            <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">{payload[0].payload.name}</p>
                            <p className="text-xl font-black" style={{ color }}>{payload[0].value} Vol</p>
                        </div>
                    )
                }
                return null
            }}
        />
        <Area type="monotone" dataKey="vol" stroke={color} strokeWidth={3} fill="url(#areaGrad)" />
    </AreaChart>
)

export default function SessionsPageClient({
    sessions,
    players,
    activeInjuries,
    exercises,
    staff,
    canManage,
    wellness = [],
    externalLoadProps = [],
    maxLoadDataProps = []
}: SessionsPageClientProps) {
    const { language, t } = useI18n()
    const { can } = usePermissions()
    const { organization, loading: orgLoading } = useCurrentOrganization()
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    const canCreate = can('sessions_readaptation', 'create') || can('sessions_prevention', 'create')

    const [filter, setFilter] = useState('all') 
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
    const [previewSession, setPreviewSession] = useState<any>(null)
    const [previewExternalLoad, setPreviewExternalLoad] = useState<any>(null)
    const [sessionToDelete, setSessionToDelete] = useState<any>(null)
    const [isDeleting, setIsDeleting] = useState(false)
    // New session panel state — uses data already in memory, NO extra server requests
    const [newSessionType, setNewSessionType] = useState<'prevention' | 'readaptation' | null>(null)
    const [newSessionPlayerId, setNewSessionPlayerId] = useState<string | null>(null)
    const [newSessionPlayerSearch, setNewSessionPlayerSearch] = useState('')
    const [externalLoadList, setExternalLoadList] = useState<any[]>(externalLoadProps || [])
    const [gpsMaxValues, setGpsMaxValues] = useState<Record<string, any>>(() => {
        if (!maxLoadDataProps || maxLoadDataProps.length === 0) return {};
        const maxes: Record<string, any> = {}
        maxLoadDataProps.forEach(row => {
            if (!maxes[row.player_id]) maxes[row.player_id] = {}
            const metrics = ['total_distance', 'player_load', 'total_distance_min', 'hsr_total', 'accelerations', 'decelerations', 'hmld', 'red_zone']
            metrics.forEach(m => {
                const val = Number(row[m]) || 0
                maxes[row.player_id][m] = Math.max(maxes[row.player_id][m] || 0, val)
            })
        })
        return maxes;
    })
    const [searchTerm, setSearchTerm] = useState('')

    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        if (externalLoadProps) setExternalLoadList(externalLoadProps)
    }, [externalLoadProps])

    useEffect(() => {
        if (maxLoadDataProps) {
            const maxes: Record<string, any> = {}
            maxLoadDataProps.forEach(row => {
                if (!maxes[row.player_id]) maxes[row.player_id] = {}
                const metrics = ['total_distance', 'player_load', 'total_distance_min', 'hsr_total', 'accelerations', 'decelerations', 'hmld', 'red_zone']
                metrics.forEach(m => {
                    const val = Number(row[m]) || 0
                    maxes[row.player_id][m] = Math.max(maxes[row.player_id][m] || 0, val)
                })
            })
            setGpsMaxValues(maxes)
        }
    }, [maxLoadDataProps])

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
    }, [previewSession, supabase, organization?.id])

    const handleDelete = async (session: any) => {
        if (!session) return
        setIsDeleting(true)
        try {
            const { error } = await supabase
                .from('sessions')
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

    // Optimizamos búsquedas convirtiendo listas en mapas O(1) con useMemo
    const externalLoadMap = useMemo(() => {
        const map = new Map();
        externalLoadList.forEach(item => {
            if (item.session_id) map.set(item.session_id, item);
        });
        return map;
    }, [externalLoadList]);

    const wellnessMap = useMemo(() => {
        const map = new Map();
        wellness.forEach(item => {
            const dateKey = item.date?.split('T')[0] || item.session_date?.split('T')[0];
            if (item.player_id && dateKey) {
                map.set(`${item.player_id}_${dateKey}`, item);
            }
        });
        return map;
    }, [wellness]);

    // Analytics: Objectives distribution
    const objectivesData = useMemo(() => {
        const counts: Record<string, number> = {}
        sessions.filter(s => s.session_type === 'prevention').forEach(s => {
            const obj = s.objective || 'General'
            counts[obj] = (counts[obj] || 0) + 1
        })
        return Object.entries(counts).map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value).slice(0, 5)
    }, [sessions])

    // Analytics: Attendance last 7 days
    const attendanceData = useMemo(() => {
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
    }, [sessions, language])

    // Analytics: Gym volume
    const gymVolumeData = useMemo(() => {
        const data: Record<string, number> = {}
        const days = 7
        for (let i = days; i >= 0; i--) {
            const date = new Date()
            date.setDate(date.getDate() - i)
            const dateStr = date.toISOString().split('T')[0]
            data[dateStr] = 0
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
    }, [sessions, language])

    const gymVolumeStats = useMemo(() => {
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
                if (date >= oneWeekAgo) thisWeekVol += vol
                else if (date >= twoWeeksAgo && date < oneWeekAgo) lastWeekVol += vol
            } catch (e) { }
        })

        const sessionsThisWeek = sessions.filter((s: any) => s.session_type === 'prevention' && new Date(s.session_date) >= oneWeekAgo).length || 1
        const sessionsLastWeek = sessions.filter((s: any) => s.session_type === 'prevention' && new Date(s.session_date) >= twoWeeksAgo && new Date(s.session_date) < oneWeekAgo).length || 1

        const avgThis = Math.round(thisWeekVol / sessionsThisWeek)
        const avgLast = Math.round(lastWeekVol / sessionsLastWeek)
        const variation = avgLast === 0 ? 0 : Math.round(((avgThis - avgLast) / avgLast) * 100)
        return { avgKg: avgThis, variation }
    }, [sessions])

    const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

    const sessionStats = useMemo(() => ({
        total: sessions.length,
        readaptation: sessions.filter((s: any) => s.session_type === 'readaptation').length,
        prevention: sessions.filter((s: any) => s.session_type === 'prevention').length,
        avgRPE: (sessions.reduce((acc: number, s: any) => acc + (Number(s.rpe) || 0), 0) / (sessions.length || 1)).toFixed(1)
    }), [sessions])

    const attendancePercent = useMemo(() => {
        const last30Days = new Date()
        last30Days.setDate(last30Days.getDate() - 30)
        const recentSessions = sessions.filter((s: any) => new Date(s.session_date) >= last30Days)
        const distinctDates = new Set(recentSessions.map((s: any) => s.session_date)).size
        const possibleSessions = distinctDates * (players?.length || 1)
        if (possibleSessions === 0) return 0
        return Math.min(100, Math.round((recentSessions.length / possibleSessions) * 100))
    }, [sessions, players])

    const attendanceColor = attendancePercent > 80 ? 'success' : attendancePercent >= 65 ? 'warning' : 'danger'

    const sessionNumbers = useMemo(() => {
        const result: Record<string, number> = {}
        const readaptation = sessions.filter(s => s.session_type === 'readaptation').sort((a, b) => new Date(a.session_date).getTime() - new Date(b.session_date).getTime())
        const prevention = sessions.filter(s => s.session_type === 'prevention').sort((a, b) => new Date(a.session_date).getTime() - new Date(b.session_date).getTime())
        readaptation.forEach((s, i) => result[s.id] = i + 1)
        prevention.forEach((s, i) => result[s.id] = i + 1)
        return result
    }, [sessions])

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
                    <p className="text-muted-foreground text-sm font-medium mt-1 ml-11 opacity-80">{t('sessions.subtitle')}</p>
                </div>
                {canCreate && (
                    <div className="relative z-10 flex gap-4">
                        <button
                            onClick={() => setNewSessionType('prevention')}
                            className="inline-flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl transition-all shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-widest"
                        >
                            <Activity className="w-4 h-4" />
                            {t('sessions.filter_prevention')}
                        </button>
                        <button
                            onClick={() => setNewSessionType('readaptation')}
                            className="inline-flex items-center gap-2 px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl transition-all shadow-lg shadow-orange-500/20 hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-widest"
                        >
                            <Trophy className="w-4 h-4" />
                            {t('sessions.filter_readaptation')}
                        </button>
                    </div>
                )}
            </div>

            {/* ── INLINE NEW SESSION PANEL ─────────────────────────────────────────
                Opens instantly using data already in memory — no server round-trip.
                This is the key performance fix: zero extra DB queries.
            ──────────────────────────────────────────────────────────────────── */}
            {newSessionType && (
                <div className="fixed inset-0 z-50 flex flex-col bg-background animate-in slide-in-from-right duration-300">
                    {/* Panel header */}
                    <div className={`flex items-center gap-4 px-6 py-4 text-white shadow-xl shrink-0 ${newSessionType === 'readaptation' ? 'bg-orange-600' : 'bg-primary'}`}>
                        <button
                            onClick={() => {
                                if (newSessionType === 'readaptation' && newSessionPlayerId) {
                                    // Go back to player grid
                                    setNewSessionPlayerId(null)
                                } else {
                                    // Close panel completely
                                    setNewSessionType(null)
                                    setNewSessionPlayerId(null)
                                    setNewSessionPlayerSearch('')
                                }
                            }}
                            className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-xl transition-all"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">{t('sessions.new.title' as any)}</p>
                            <h2 className="text-xl font-black tracking-tight flex items-center gap-2">
                                {newSessionType === 'readaptation' ? (
                                    <><Activity className="w-5 h-5 text-orange-200" /> {t('sessions.new.readaptation.title' as any)}</>
                                ) : (
                                    <><Users className="w-5 h-5 text-blue-200" /> {t('sessions.new.prevention.title' as any)}</>
                                )}
                            </h2>
                        </div>
                    </div>

                    {/* Panel body — scrollable */}
                    <div className="flex-1 overflow-y-auto p-6 md:p-8">
                        {newSessionType === 'readaptation' && !newSessionPlayerId ? (
                            // ── Player grid (photo + search) ──────────────────────────────────
                            <div className="animate-in fade-in duration-300">
                                <div className="flex flex-col items-center mb-10 max-w-2xl mx-auto text-center">
                                    <h2 className="text-3xl font-black mb-3 tracking-tight">{t('sessions.readapt_select_player' as any)}</h2>
                                    <p className="text-muted-foreground mb-8">{t('sessions.readapt_select_subtitle' as any)}</p>
                                    <div className="w-full relative group">
                                        <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-primary opacity-40 group-focus-within:opacity-100 transition-opacity" />
                                        <input
                                            type="text"
                                            placeholder={t('players.filter_by_player' as any) || 'Buscar jugador...'}
                                            value={newSessionPlayerSearch}
                                            onChange={(e) => setNewSessionPlayerSearch(e.target.value)}
                                            className="w-full bg-card/60 backdrop-blur-md border border-border/50 rounded-3xl py-5 pl-16 pr-6 font-bold text-lg focus:ring-4 focus:ring-primary/10 transition-all outline-none"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                                    {players
                                        .filter(p => !newSessionPlayerSearch || p.name.toLowerCase().includes(newSessionPlayerSearch.toLowerCase()))
                                        .map(player => (
                                            <button
                                                key={player.id}
                                                onClick={() => setNewSessionPlayerId(player.id)}
                                                className="premium-card p-5 flex flex-col items-center gap-3 hover:bg-primary/5 hover:border-primary/40 transition-all hover:scale-105 active:scale-95 group"
                                            >
                                                <div className="rounded-full border-4 border-background shadow-lg overflow-hidden group-hover:border-primary/40 transition-colors" style={{ width: 72, height: 72 }}>
                                                    {player.photo_url ? (
                                                        <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full bg-muted flex items-center justify-center text-xl font-black text-primary/40">
                                                            {player.name.charAt(0)}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="text-center">
                                                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-0.5">#{player.number || '?'}</p>
                                                    <p className="text-sm font-black tracking-tight truncate w-full px-1">{player.name}</p>
                                                </div>
                                            </button>
                                        ))}
                                </div>
                            </div>
                        ) : newSessionType === 'readaptation' && newSessionPlayerId ? (
                            // ── Readaptation form (player already chosen) ──────────────────────
                            <ReadaptationSessionForm
                                key={`readaptation-inline-${newSessionPlayerId}`}
                                players={players}
                                activeInjuries={activeInjuries}
                                exercises={exercises}
                                staff={staff}
                                wellness={wellness}
                                initialData={{ player_id: newSessionPlayerId }}
                                onSuccess={() => {
                                    setNewSessionType(null)
                                    setNewSessionPlayerId(null)
                                    setNewSessionPlayerSearch('')
                                    router.refresh()
                                }}
                            />
                        ) : (
                            // ── Prevention form ────────────────────────────────────────────────
                            <SessionForm
                                key="prevention-inline"
                                type="prevention"
                                players={players}
                                activeInjuries={activeInjuries}
                                exercises={exercises}
                                staff={staff}
                                wellness={wellness}
                                onSuccess={() => {
                                    setNewSessionType(null)
                                    router.refresh()
                                }}
                            />
                        )}
                    </div>
                </div>
            )}

            {/* Indicators */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <KPIStatCard title={t('sessions.filter_readaptation')} value={sessionStats.readaptation} icon={Activity} color="orange" />
                <KPIStatCard title={t('sessions.filter_prevention')} value={sessionStats.prevention} icon={Activity} color="primary" />
                <KPIStatCard title={t('sessions.indicators.attendance' as any)} value={`${attendancePercent}%`} icon={Users} color={attendanceColor} />
                <KPIStatCard title={t('sessions.indicators.load_avg' as any)} value={<div className="flex items-baseline gap-1">{gymVolumeStats.avgKg}<span className="text-xl font-bold tracking-normal opacity-50">kg</span></div>} secondaryValue={<span className={gymVolumeStats.variation >= 0 ? 'text-emerald-500' : 'text-red-500'}>{gymVolumeStats.variation >= 0 ? '+' : ''}{gymVolumeStats.variation}% vs sem anterior</span>} icon={Dumbbell} color="primary" />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="premium-card p-6 bg-card/60 backdrop-blur-md flex flex-col">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-2.5 bg-blue-500/10 rounded-2xl"><Trophy className="w-5 h-5 text-blue-500" /></div>
                        <div>
                            <h3 className="text-lg font-black text-foreground tracking-tight uppercase tracking-widest leading-none truncate whitespace-nowrap">{t('sessions.charts.objectives' as any)}</h3>
                            <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 italic tracking-widest mt-0.5">{t('sessions.filter_prevention').toUpperCase()}</p>
                        </div>
                    </div>
                    <div className="flex-1 h-48 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={objectivesData} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={8} dataKey="value" stroke="none">
                                    {objectivesData.map((entry, index) => <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                                </Pie>
                                <Tooltip />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="premium-card p-6 bg-card/60 backdrop-blur-md flex flex-col">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-2.5 bg-emerald-500/10 rounded-2xl"><CheckCircle2 className="w-5 h-5 text-emerald-500" /></div>
                        <div>
                            <h3 className="text-lg font-black text-foreground tracking-tight uppercase tracking-widest leading-none truncate whitespace-nowrap">{t('sessions.charts.attendance' as any)}</h3>
                            <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 italic tracking-widest mt-0.5">{t('common.date').toUpperCase()}</p>
                        </div>
                    </div>
                    <div className="flex-1 h-48 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={attendanceData}>
                                <defs>
                                    <linearGradient id="attGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#10b981" stopOpacity={1} />
                                        <stop offset="100%" stopColor="#10b981" stopOpacity={0.6} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="name" />
                                <YAxis />
                                <Tooltip />
                                <Bar dataKey="count" fill="url(#attGrad)" radius={[8, 8, 2, 2]} barSize={32} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="premium-card p-6 bg-card/60 backdrop-blur-md flex flex-col">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-2.5 bg-primary/10 rounded-2xl"><Activity className="w-5 h-5 text-primary" /></div>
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

            {/* Quick Filter */}
            <div className="premium-card p-4 overflow-hidden flex flex-col bg-card/60 backdrop-blur-md">
                <div className="flex items-center gap-2 mb-4 px-2">
                    <Search className="w-3.5 h-3.5 text-primary/50" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600 dark:text-zinc-400">{t('players.filter_by_player')}</span>
                </div>
                <div className="flex overflow-x-auto no-scrollbar gap-3 px-1 pb-4">
                    <button onClick={() => setSelectedPlayerId(null)} className={cn("flex flex-col items-center justify-center gap-2 p-4 rounded-2xl transition-all border-2 min-w-[100px]", !selectedPlayerId ? "bg-primary/5 border-primary" : "bg-transparent border-transparent")}>
                        <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary/40"><Activity className="w-7 h-7" /></div>
                        <span className="text-xs font-black uppercase tracking-tight">{t('common.all')}</span>
                    </button>
                    {players.map(p => (
                        <button key={p.id} onClick={() => setSelectedPlayerId(selectedPlayerId === p.id ? null : p.id)} className={cn("flex flex-col items-center justify-center gap-2 p-4 rounded-2xl transition-all border-2 min-w-[100px]", selectedPlayerId === p.id ? "bg-primary/5 border-primary" : "bg-transparent border-transparent")}>
                            <div className="w-14 h-14 rounded-full overflow-hidden border-2 bg-muted relative">{p.photo_url ? <img src={p.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-primary font-black">{p.name?.charAt(0)}</div>}</div>
                            <span className="text-xs font-black uppercase tracking-tight w-full text-center truncate">{p.name?.split(' ')[0]}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Session List */}
            <div className="space-y-4">
                <div className="flex gap-2">
                    {['all', 'prevention', 'readaptation'].map(f => (
                        <button key={f} onClick={() => setFilter(f)} className={cn("px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider", filter === f ? "bg-primary text-white" : "bg-muted/40 text-muted-foreground")}>{t(`sessions.filter_${f}` as any)}</button>
                    ))}
                </div>

                <div className="flex flex-col gap-3">
                    {filteredSessions.length === 0 ? (
                        <div className="py-20 text-center opacity-40 border-2 border-dashed rounded-3xl"><p className="text-lg font-bold uppercase tracking-widest">{t('sessions.no_sessions' as any)}</p></div>
                    ) : (
                        filteredSessions.map(session => {
                            const sessionDate = session.session_date?.substring(0, 10);
                            return (
                                <SessionRow
                                    key={session.id}
                                    session={session}
                                    sessionNumber={sessionNumbers[session.id] || 0}
                                    t={t}
                                    language={language}
                                    onPreview={(e: any) => { e.stopPropagation(); setPreviewSession(session); }}
                                    onDeleteRequest={(e: any) => { e.stopPropagation(); setSessionToDelete(session); }}
                                    externalLoadPreview={externalLoadMap.get(session.id)}
                                    maxValues={gpsMaxValues[session.player_id] || {}}
                                    onClickSession={() => router.push(`/sessions/${session.id}`)}
                                    todayWellness={wellnessMap.get(`${session.player_id}_${sessionDate}`)}
                                />
                            );
                        })
                    )}
                </div>
            </div>

            {/* Modals - Deletion Confirm */}
            {sessionToDelete && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => setSessionToDelete(null)} />
                    <div className="relative bg-card rounded-[2.5rem] p-12 max-w-sm w-full text-center">
                        <div className="w-20 h-20 bg-rose-500/10 text-rose-500 rounded-3xl flex items-center justify-center mx-auto mb-8"><Trash2 size={40} /></div>
                        <h3 className="text-2xl font-black mb-4 uppercase">{t('common.confirm_delete')}</h3>
                        <div className="flex flex-col gap-3">
                            <button onClick={() => handleDelete(sessionToDelete)} disabled={isDeleting} className="w-full bg-rose-500 text-white font-black h-14 rounded-2xl uppercase text-xs tracking-widest">{isDeleting ? 'Eliminando...' : t('common.delete')}</button>
                            <button onClick={() => setSessionToDelete(null)} className="w-full h-14 rounded-2xl font-black text-muted-foreground bg-muted">CANCELAR</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

function KPIStatCard({ title, value, secondaryValue, icon: Icon, color, isActive, onClick }: any) {
    const colorStyles = {
        primary: { bg: 'bg-primary/10', text: 'text-primary' },
        orange: { bg: 'bg-orange-500/10', text: 'text-orange-500' },
        success: { bg: 'bg-emerald-500/10', text: 'text-emerald-500' },
        danger: { bg: 'bg-red-500/10', text: 'text-red-500' },
        warning: { bg: 'bg-amber-500/10', text: 'text-amber-500' },
    }
    const styles = colorStyles[color as keyof typeof colorStyles] || colorStyles.primary

    return (
        <div onClick={onClick} className={`premium-card p-5 group transition-all duration-300 ${onClick ? 'cursor-pointer hover:-translate-y-1' : ''}`}>
            <div className="flex justify-between items-start">
                <div className="flex-1">
                    <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-1">{title}</p>
                    <div className={`text-4xl font-black tracking-tighter ${styles.text}`}>{value}</div>
                    {secondaryValue && <p className="text-[9px] font-black opacity-30 mt-1 uppercase">{secondaryValue}</p>}
                </div>
                <div className={`p-3 rounded-xl ${styles.bg} ${styles.text}`}><Icon className="h-5 w-5" /></div>
            </div>
        </div>
    )
}

function SessionRow({ session, sessionNumber, t, language, onPreview, onDeleteRequest, externalLoadPreview, maxValues, onClickSession, todayWellness }: any) {
    const isPrevention = session.session_type === 'prevention'
    const exercises = typeof session.exercises === 'string' ? JSON.parse(session.exercises) : (session.exercises || [])

    let wellnessScore = null
    let wellnessColorClass = 'bg-slate-100 text-slate-400'

    if (todayWellness) {
        // Cálculo del score de bienestar 1-5 (5 es óptimo)
        const avg = ((todayWellness.sleep_quality || 3) + (6-(todayWellness.stress_level || 3)) + (6-(todayWellness.fatigue_level || 3)) + (6-(todayWellness.pain_level || 3)) + (todayWellness.mood_level || 3)) / 5
        wellnessScore = avg.toFixed(1)
        if (avg >= 4) wellnessColorClass = 'bg-emerald-500/20 text-emerald-600'
        else if (avg >= 3) wellnessColorClass = 'bg-amber-500/20 text-amber-600'
        else wellnessColorClass = 'bg-rose-500/20 text-rose-600'
    }

    const getPerc = (val: number, max: number) => Math.min(100, Math.round((Number(val) / (Number(max) || 1)) * 100)) || 0

    return (
        <div onClick={onClickSession} className="premium-card p-4 flex items-center justify-between group hover:bg-muted/30 transition-all cursor-pointer gap-4">
            <div className="flex items-center gap-4 flex-1">
                <div className={cn("w-1.5 h-10 rounded-full", isPrevention ? "bg-primary" : "bg-orange-500")} />
                <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 bg-muted">
                    {session.player?.photo_url ? <img src={session.player.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center font-black">{session.player?.name?.charAt(0)}</div>}
                    {wellnessScore && <div className={cn("absolute -top-1 -left-1 w-6 h-6 rounded-lg flex items-center justify-center text-[8px] font-black border", wellnessColorClass)}>{wellnessScore}</div>}
                </div>
                <div>
                    <h3 className="text-sm font-black uppercase tracking-tight">{session.player?.name || 'Player'}</h3>
                    <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] font-black text-muted-foreground opacity-50 uppercase">{session.session_date ? new Date((session.session_date.substring(0, 10)) + 'T12:00:00').toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '-'}</span>
                        <span className="text-[10px] font-black px-2 py-0.5 bg-muted rounded-full uppercase opacity-60">Sess. {sessionNumber}</span>
                    </div>
                </div>
            </div>

            <div className="hidden md:flex items-center gap-8">
                <div className="text-center">
                    <p className="text-[9px] font-black text-muted-foreground uppercase mb-0.5">RPE</p>
                    <p className="text-lg font-black text-primary">{session.rpe || '-'}</p>
                </div>
                <div className="text-center">
                    <p className="text-[9px] font-black text-muted-foreground uppercase mb-0.5">MIN</p>
                    <p className="text-lg font-black">{session.duration_minutes || '-'}</p>
                </div>
                {externalLoadPreview && (
                    <div className="flex gap-2">
                        {[{l:'DIST',v:getPerc(externalLoadPreview.total_distance, maxValues?.total_distance)},{l:'LOAD',v:getPerc(externalLoadPreview.player_load, maxValues?.player_load)}].map(m => (
                            <div key={m.l} className="text-center border-l pl-2">
                                <p className="text-[8px] font-black text-muted-foreground">{m.l}</p>
                                <p className="text-xs font-black">{m.v}%</p>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="flex items-center gap-2">
                <button onClick={onPreview} className="p-2 hover:bg-primary/10 rounded-xl transition-all text-muted-foreground hover:text-primary"><FileText className="w-5 h-5" /></button>
                <button onClick={onDeleteRequest} className="p-2 hover:bg-rose-500/10 rounded-xl transition-all text-muted-foreground hover:text-rose-500"><Trash2 className="w-5 h-5" /></button>
                <ChevronRight className="w-5 h-5 text-muted-foreground opacity-20 group-hover:opacity-100 transition-all group-hover:translate-x-1" />
            </div>
        </div>
    )
}
