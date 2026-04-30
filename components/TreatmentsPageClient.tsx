'use client'

import { useState, useEffect } from 'react'
import { Plus, Filter, X, Activity, Calendar, FileText, TrendingUp, PieChart as PieChartIcon, Search, User, Copy } from 'lucide-react'
import Image from 'next/image'
import TreatmentForm from './TreatmentForm'
import TreatmentCalendar from './TreatmentCalendar'
import { formatTime } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, CartesianGrid } from 'recharts'
import { PermissionGate } from '@/components/PermissionGate'
import PhysioReport from '@/components/physiotherapy/PhysioReport'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useMethodology } from '@/hooks/useMethodology'

interface TreatmentsPageClientProps {
    treatments: any[]
    activeInjuries: any[]
    sessions: any[]
    players: any[]
    organizationId: string
}

export default function TreatmentsPageClient({ treatments, activeInjuries, sessions, players, organizationId }: TreatmentsPageClientProps) {
    const { t } = useI18n()
    const { getPhaseColor, getTranslatedName, phases } = useMethodology()
    const [filter, setFilter] = useState<'day' | 'week' | 'month' | 'all'>('week')
    const [treatmentTypeFilter, setTreatmentTypeFilter] = useState<'all' | 'lesion' | 'preventive'>('all')
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
    const [selectedPhysioId, setSelectedPhysioId] = useState<string | null>(null)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [isReportOpen, setIsReportOpen] = useState(false)
    const [editingTreatment, setEditingTreatment] = useState<any>(null)
    const [initialDate, setInitialDate] = useState<string | undefined>(undefined)
    const [staffList, setStaffList] = useState<any[]>([])
    const [mounted, setMounted] = useState(false)

    const supabase = createClient()

    // Body scroll lock
    useEffect(() => {
        if (isModalOpen || isReportOpen) {
            document.body.style.overflow = 'hidden'
        } else {
            document.body.style.overflow = 'unset'
        }
        return () => {
            document.body.style.overflow = 'unset'
        }
    }, [isModalOpen, isReportOpen])

    useEffect(() => {
        setMounted(true)
        loadStaff()
    }, [])

    const loadStaff = async () => {
        try {
            const { data, error } = await supabase
                .from('staff')
                .select('id, first_name, last_name, role, photo_url')
                .eq('organization_id', organizationId)
                .eq('active', true)
                .order('first_name')
            if (data) setStaffList(data)
        } catch (err) {
            console.error('Unexpected error loading staff:', err)
        }
    }

    const getFilteredTreatments = () => {
        const now = new Date()
        const todayStr = now.toISOString().split('T')[0]

        return treatments.filter(t => {
            const matchesType = treatmentTypeFilter === 'all' ||
                (treatmentTypeFilter === 'lesion' && t.treatment_type === 'lesion') ||
                (treatmentTypeFilter === 'preventive' && t.treatment_type === 'preventivo');
            if (!matchesType) return false;

            const matchesPlayer = !selectedPlayerId || t.player_id === selectedPlayerId;
            if (!matchesPlayer) return false;
            const matchesPhysio = !selectedPhysioId || t.staff_id === selectedPhysioId || t.fisio_id === selectedPhysioId;
            if (!matchesPhysio) return false;

            const tDate = new Date(t.treatment_date)
            const tDateStr = t.treatment_date.split('T')[0]

            if (filter === 'day') return tDateStr === todayStr
            if (filter === 'week') {
                const oneWeekAgo = new Date()
                oneWeekAgo.setDate(now.getDate() - 7)
                return tDate >= oneWeekAgo
            }
            if (filter === 'month') return tDate.getMonth() === now.getMonth() && tDate.getFullYear() === now.getFullYear()
            return true
        })
    }

    const filteredData = getFilteredTreatments()

    const barData = (() => {
        const counts: Record<string, number> = {}
        filteredData.forEach(t => {
            const date = new Date(t.treatment_date)
            const key = (filter === 'all' || filter === 'month')
                ? date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
                : date.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })
            counts[key] = (counts[key] || 0) + 1
        })
        return Object.entries(counts).map(([name, value]) => ({ name, value }))
    })()

    const pieData = (() => {
        const counts: Record<string, number> = {}
        filteredData.forEach(t => {
            const zone = t.body_zone || 'General'
            counts[zone] = (counts[zone] || 0) + 1
        })
        return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5)
    })()

    const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

    const IntensityBadge = ({ intensity }: { intensity: string }) => {
        const colors = {
            baja: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
            media: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
            alta: 'bg-red-500/10 text-red-500 border-red-500/20'
        }
        return <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border shadow-sm ${colors[intensity as keyof typeof colors] || 'bg-slate-500/10 text-slate-500 border-slate-500/20'}`}>{intensity}</span>
    }

    const handleAdd = (date?: string) => {
        setEditingTreatment(null)
        setInitialDate(date || new Date().toISOString().split('T')[0])
        setIsModalOpen(true)
    }

    const handleEdit = (treatment: any) => {
        setEditingTreatment(treatment)
        setInitialDate(undefined)
        setIsModalOpen(true)
    }

    const handleDuplicate = (e: React.MouseEvent, treatment: any) => {
        e.stopPropagation()
        const duplicatedTreatment = { ...treatment }
        delete duplicatedTreatment.id // Remove id to treat it as a new record
        setEditingTreatment(duplicatedTreatment)
        setInitialDate(undefined)
        setIsModalOpen(true)
    }

    // Helper to get phase for a specific date and injury
    const getPhaseForDate = (dateStr: string, injuryId: string) => {
        const injury = activeInjuries.find(i => i.id === injuryId);
        if (!injury) return null;

        const d = new Date(dateStr)
        const time = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

        // Check competitive discharge
        if (injury.competitive_discharge_date) {
            const cDate = new Date(injury.competitive_discharge_date)
            const comp = new Date(cDate.getFullYear(), cDate.getMonth(), cDate.getDate()).getTime()
            if (time >= comp) return { name: t('players.available'), color: '#10B981' };
        }

        let sortOrder = 1; // Default
        if (injury.medical_discharge_date) {
            const mDate = new Date(injury.medical_discharge_date)
            const med = new Date(mDate.getFullYear(), mDate.getMonth(), mDate.getDate()).getTime()
            if (time >= med) sortOrder = 2;
        }
        if (injury.sport_discharge_date) {
            const sDate = new Date(injury.sport_discharge_date)
            const sport = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate()).getTime()
            if (time >= sport) sortOrder = 3;
        }

        // Latest session for this injury ON OR BEFORE this date
        const relevantSessions = sessions
            .filter(s => {
                if (s.injury_id !== injuryId) return false;
                const sd = new Date(s.session_date)
                const stime = new Date(sd.getFullYear(), sd.getMonth(), sd.getDate()).getTime()
                return stime <= time
            })
            .sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime());

        if (relevantSessions.length > 0) {
            const lastSession = relevantSessions[0];
            const sPhaseName = lastSession.phase || lastSession.readaptation_phase;
            const sPhase = phases.find(p =>
                p.name_es === sPhaseName ||
                p.name_en === sPhaseName ||
                getTranslatedName(p) === sPhaseName
            );

            if (sPhase) {
                if (sPhase.sort_order >= sortOrder || sPhase.sort_order === 4) {
                    sortOrder = sPhase.sort_order;
                }
            }
        }

        if (phases.length === 0) return { name: '...', color: '#3B82F6' };

        const phaseObj = phases.find(p => p.sort_order === sortOrder) || phases[0];
        if (!phaseObj) return { name: '...', color: '#3B82F6' };

        const name = getTranslatedName(phaseObj);
        return { name, color: phaseObj.color || getPhaseColor(name) };
    };

    const alerts = (() => {
        const result: Array<{ type: 'warning' | 'info'; message: string }> = []
        const zonePlayerCounts: Record<string, Set<string>> = {}
        filteredData.forEach(t => {
            const zone = t.body_zone
            if (!zone) return
            if (!zonePlayerCounts[zone]) zonePlayerCounts[zone] = new Set()
            zonePlayerCounts[zone].add(t.player_id)
        })
        Object.entries(zonePlayerCounts).forEach(([zone, pSet]) => {
            if (pSet.size > 4) result.push({ type: 'warning', message: `${t('common.alert') || 'Alerta'}: >4 tratados de ${zone} (${pSet.size})` })
        })
        const playerZoneDays: Record<string, Record<string, Set<string>>> = {}
        filteredData.forEach(t => {
            if (!t.player_id || !t.body_zone) return
            const dateStr = t.treatment_date.split('T')[0]
            if (!playerZoneDays[t.player_id]) playerZoneDays[t.player_id] = {}
            if (!playerZoneDays[t.player_id][t.body_zone]) playerZoneDays[t.player_id][t.body_zone] = new Set()
            playerZoneDays[t.player_id][t.body_zone].add(dateStr)
        })
        Object.entries(playerZoneDays).forEach(([playerId, zones]) => {
            const player = players.find(p => p.id === playerId)
            const playerName = player ? player.name.split(' ')[0] : 'Jugador'
            Object.entries(zones).forEach(([zone, days]) => {
                if (days.size >= 3) result.push({ type: 'info', message: `${playerName}: ${days.size} días con ${zone}` })
            })
        })
        return result
    })()

    return (
        <>
            <div className="space-y-8 pb-12">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-center gap-6 glass p-8 rounded-[2.5rem] shadow-xl border-white/20 dark:border-white/5 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />

                    <div className="relative z-10">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-primary/10 rounded-xl">
                                <Activity className="text-primary w-6 h-6" />
                            </div>
                            <h1 className="text-3xl font-black text-foreground tracking-tight">{t('treatments.page_title')}</h1>
                        </div>
                        <p className="text-muted-foreground text-sm font-medium mt-1 ml-11 opacity-80">
                            {t('treatments.subtitle')}
                        </p>
                    </div>

                    <div className="relative z-10 flex gap-4">
                        <button
                            onClick={() => setIsReportOpen(true)}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-white/50 dark:bg-zinc-800/50 backdrop-blur-md text-foreground border border-white/20 rounded-xl font-black text-[9px] uppercase tracking-widest hover:bg-white/80 dark:hover:bg-zinc-800 transition-all shadow-sm active:scale-95"
                        >
                            <FileText className="w-4 h-4 text-primary" />
                            {t('treatments.reports_btn')}
                        </button>
                        <PermissionGate resource="treatments" action="create">
                            <button
                                onClick={() => handleAdd()}
                                className="inline-flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl transition-all shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 font-black text-[10px] uppercase tracking-widest"
                            >
                                <Plus className="h-4 w-4" />
                                {t('treatments.list.new_record')}
                            </button>
                        </PermissionGate>
                    </div>
                </div>

                {/* Filter Section */}
                <div className="flex flex-col gap-6">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 px-2">
                        <div className="flex flex-col md:flex-row items-center gap-6">
                            {/* Time Tabs */}
                            <div className="bg-muted/30 p-1.5 rounded-2xl border border-border/50 shadow-inner flex overflow-x-auto no-scrollbar">
                                {['day', 'week', 'month', 'all'].map((tab) => (
                                    <button
                                        key={tab}
                                        onClick={() => setFilter(tab as any)}
                                        className={`px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all duration-300 whitespace-nowrap ${filter === tab
                                            ? 'bg-white dark:bg-zinc-800 text-primary shadow-lg scale-105'
                                            : 'text-muted-foreground hover:text-foreground opacity-60'}`}
                                    >
                                        {t(`treatments.filters.${tab}` as any)}
                                    </button>
                                ))}
                            </div>

                            {/* Type Filter */}
                            <div className="bg-muted/30 p-1.5 rounded-2xl border border-border/50 shadow-inner flex overflow-x-auto no-scrollbar">
                                <button
                                    onClick={() => setTreatmentTypeFilter('all')}
                                    className={`px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all duration-300 whitespace-nowrap ${treatmentTypeFilter === 'all'
                                        ? 'bg-white dark:bg-zinc-800 text-primary shadow-lg scale-105'
                                        : 'text-muted-foreground hover:text-foreground opacity-60'}`}
                                >
                                    {t('common.all')}
                                </button>
                                <button
                                    onClick={() => setTreatmentTypeFilter('preventive')}
                                    className={`px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all duration-300 whitespace-nowrap ${treatmentTypeFilter === 'preventive'
                                        ? 'bg-primary/10 text-primary border border-primary/20 shadow-lg scale-105'
                                        : 'text-muted-foreground hover:text-foreground opacity-60'}`}
                                >
                                    {t('treatments.types.preventive')}
                                </button>
                                <button
                                    onClick={() => setTreatmentTypeFilter('lesion')}
                                    className={`px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all duration-300 whitespace-nowrap ${treatmentTypeFilter === 'lesion'
                                        ? 'bg-red-500/10 text-red-600 border border-red-500/20 shadow-lg scale-105'
                                        : 'text-muted-foreground hover:text-foreground opacity-60'}`}
                                >
                                    {t('treatments.types.injury')}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 px-2">
                        {/* Staff Filter */}
                        <div className="premium-card p-4 bg-card/40 backdrop-blur-sm shadow-sm overflow-hidden flex flex-col h-[140px]">
                            <div className="flex items-center gap-2 mb-4 px-2">
                                <User className="w-3.5 h-3.5 text-primary/50" />
                                <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground opacity-40">{t('staff.filters_title' as any) || "STAFF"}</span>
                            </div>
                            <div className="flex-1 overflow-x-auto no-scrollbar flex items-center gap-3 px-1">
                                <button
                                    onClick={() => setSelectedPhysioId(null)}
                                    className={`flex flex-col items-center gap-2 min-w-[70px] p-2 rounded-2xl transition-all duration-300 border-2 ${!selectedPhysioId ? 'bg-primary/5 border-primary shadow-lg' : 'bg-transparent border-transparent hover:bg-muted/40'}`}
                                >
                                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                        <Activity className="w-6 h-6" />
                                    </div>
                                    <span className="text-[9px] font-black uppercase tracking-tight">{t('common.all')}</span>
                                </button>
                                {staffList.filter(s => s.role?.toLowerCase().includes('fisio') || s.role?.toLowerCase().includes('staff')).map(physio => (
                                    <button
                                        key={physio.id}
                                        onClick={() => setSelectedPhysioId(physio.id === selectedPhysioId ? null : physio.id)}
                                        className={`flex flex-col items-center gap-2 min-w-[70px] p-2 rounded-2xl transition-all duration-300 border-2 ${selectedPhysioId === physio.id ? 'bg-primary/5 border-primary shadow-lg' : 'bg-transparent border-transparent hover:bg-muted/40'}`}
                                    >
                                        <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white dark:border-zinc-800 shadow-sm relative">
                                            {physio.photo_url ? (
                                                <Image src={physio.photo_url} alt={physio.first_name} fill className="object-cover" />
                                            ) : (
                                                <div className="w-full h-full bg-muted flex items-center justify-center text-primary/40 font-black text-[10px]">
                                                    {physio.first_name.charAt(0)}{physio.last_name.charAt(0)}
                                                </div>
                                            )}
                                        </div>
                                        <span className="text-[9px] font-black uppercase tracking-tight w-full text-center truncate">{physio.first_name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Player Filter */}
                        <div className="premium-card p-4 bg-card/40 backdrop-blur-sm shadow-sm overflow-hidden flex flex-col h-[140px]">
                            <div className="flex items-center gap-2 mb-4 px-2">
                                <Search className="w-3.5 h-3.5 text-primary/50" />
                                <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground opacity-40">{t('players.filter_by_player')}</span>
                            </div>
                            <div className="flex-1 overflow-y-auto no-scrollbar grid grid-cols-4 sm:grid-cols-6 gap-2 px-1 pb-2">
                                <button
                                    onClick={() => setSelectedPlayerId(null)}
                                    className={`flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl transition-all duration-300 border ${!selectedPlayerId ? 'bg-primary/10 border-primary/40' : 'bg-transparent border-transparent hover:bg-muted/40'}`}
                                >
                                    <Activity className="w-4 h-4 text-primary/50" />
                                    <span className="text-[8px] font-black uppercase tracking-tight">{t('common.all')}</span>
                                </button>
                                {players.map(player => (
                                    <button
                                        key={player.id}
                                        onClick={() => setSelectedPlayerId(player.id === selectedPlayerId ? null : player.id)}
                                        className={`flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl transition-all duration-300 border ${selectedPlayerId === player.id ? 'bg-primary/10 border-primary/40' : 'bg-transparent border-transparent hover:bg-muted/40'}`}
                                    >
                                        <div className="w-10 h-10 rounded-full overflow-hidden border border-white dark:border-zinc-700 shadow-sm bg-muted relative">
                                            {player.photo_url ? (
                                                <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-muted-foreground font-black text-xs">{player.name.charAt(0)}</div>
                                            )}
                                        </div>
                                        <span className="text-[8px] font-black uppercase tracking-tight w-full text-center truncate">{player.name.split(' ')[0]}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Charts Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="premium-card p-6 h-80 flex flex-col bg-card/60 backdrop-blur-sm">
                        <h3 className="text-[10px] font-black text-muted-foreground mb-6 uppercase tracking-[0.2em] flex items-center gap-2 opacity-40">
                            <TrendingUp className="w-4 h-4 text-primary" />
                            {t('treatments.charts.volume')}
                        </h3>
                        <div className="flex-1 min-h-0">
                            {mounted && (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor="#3b82f6" stopOpacity={1} />
                                                <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.6} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.2} />
                                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} interval={0} dy={5} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }} />
                                        <Tooltip
                                            cursor={{ fill: 'transparent' }}
                                            content={({ active, payload, label }) => {
                                                if (active && payload && payload.length) {
                                                    return (
                                                        <div className="bg-background/90 backdrop-blur-2xl border border-white/20 p-4 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.2)] animate-in zoom-in duration-300">
                                                            <p className="text-[10px] font-black text-muted-foreground uppercase mb-2 tracking-[0.2em]">{label}</p>
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-3 h-3 rounded-full bg-primary shadow-[0_0_12px_rgba(59,130,246,0.8)] animate-pulse" />
                                                                <p className="text-xl font-black tracking-tight text-foreground">
                                                                    {payload[0].value} <span className="text-[10px] uppercase text-muted-foreground font-bold">{t('treatments.label' as any)}</span>
                                                                </p>
                                                            </div>
                                                        </div>
                                                    )
                                                }
                                                return null
                                            }}
                                        />
                                        <Bar dataKey="value" fill="url(#volGrad)" radius={[6, 6, 2, 2]} barSize={24} />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>

                    <div className="premium-card p-6 h-80 flex flex-col bg-card/60 backdrop-blur-sm">
                        <h3 className="text-[10px] font-black text-muted-foreground mb-6 uppercase tracking-[0.2em] flex items-center gap-2 opacity-40">
                            <PieChartIcon className="w-4 h-4 text-purple-500" />
                            {t('treatments.charts.zones')}
                        </h3>
                        <div className="flex-1 min-h-0">
                            {mounted && (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={pieData}
                                            innerRadius={60}
                                            outerRadius={85}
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
                                                        <div className="bg-background/80 backdrop-blur-xl border border-white/20 p-2 rounded-xl shadow-xl">
                                                            <p className="text-[9px] font-black uppercase text-muted-foreground mb-1 tracking-widest">{payload[0].name}</p>
                                                            <p className="text-sm font-black text-primary">{payload[0].value}</p>
                                                        </div>
                                                    )
                                                }
                                                return null
                                            }}
                                        />
                                        <Legend verticalAlign="bottom" align="center" iconType="circle" formatter={(value) => <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest opacity-60 ml-1">{value}</span>} />
                                    </PieChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>

                    <div className="premium-card p-6 h-80 flex flex-col bg-card/60 backdrop-blur-sm border-red-500/10 hover:border-red-500/20 shadow-red-500/5">
                        <h3 className="text-[10px] font-black mb-6 flex items-center gap-2 text-red-500 uppercase tracking-[0.2em]">
                            <Activity className="w-4 h-4 animate-bell" />
                            {t('common.alerts')}
                        </h3>
                        <div className="flex-1 overflow-y-auto pr-1 space-y-3 custom-scrollbar">
                            {alerts.length > 0 ? (
                                alerts.map((alert, idx) => (
                                    <div key={idx} className={`p-4 rounded-3xl border flex items-start gap-4 transition-all duration-300 ${alert.type === 'warning' ? 'bg-red-500/5 border-red-500/10 text-red-700 dark:text-red-300' : 'bg-blue-500/5 border-blue-500/10 text-blue-700 dark:text-blue-300'}`}>
                                        <div className={`mt-0.5 p-2.5 rounded-2xl shadow-sm ${alert.type === 'warning' ? 'bg-white/80 dark:bg-red-900/30 text-red-500 shadow-red-500/10' : 'bg-white/80 dark:bg-blue-900/30 text-blue-500 shadow-blue-500/10'}`}>
                                            <Activity className="w-3.5 h-3.5" />
                                        </div>
                                        <p className="text-[11px] font-black leading-snug uppercase tracking-tight">
                                            {alert.message}
                                        </p>
                                    </div>
                                ))
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-10">
                                    <Activity className="w-16 h-16 mb-4" />
                                    <p className="text-[10px] font-black uppercase tracking-[0.3em]">{t('common.no_alerts')}</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Calendar Integration */}
                <div className="premium-card p-8 bg-card/60 backdrop-blur-sm">
                    <TreatmentCalendar
                        treatments={treatments}
                        view={filter}
                        onDateClick={(date) => handleAdd(date)}
                        onEventClick={(t) => handleEdit(t)}
                        onViewChange={(newView) => setFilter(newView)}
                    />
                </div>

                {/* Latest Treatments Table */}
                <div className="premium-card overflow-hidden bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl border-white/20 dark:border-white/5">
                    <div className="p-8 border-b border-border/50 flex justify-between items-center bg-muted/20">
                        <div>
                            <h2 className="text-xl font-black text-foreground tracking-tight uppercase tracking-[0.05em]">{t('treatments.list.title')}</h2>
                            <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 mt-1 tracking-widest">{filteredData.length} {t('treatments.list.records_found')}</p>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-muted/30">
                                <tr>
                                    <th className="py-5 px-8 text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-60 italic">{t('treatments.table.player')}</th>
                                    <th className="py-5 px-8 text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-60 italic">{t('treatments.table.type_technique')}</th>
                                    <th className="py-5 px-8 text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-60 italic">{t('treatments.table.zone')}</th>
                                    <th className="py-5 px-8 text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-60 italic">{t('treatments.table.date')}</th>
                                    <th className="py-5 px-8 text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-60 italic">{t('treatments.table.intensity')}</th>
                                    <th className="py-5 px-4 text-right"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                                {filteredData.length > 0 ? filteredData.map((treatment) => (
                                    <tr
                                        key={treatment.id}
                                        className="hover:bg-primary/5 transition-colors group cursor-pointer"
                                        onClick={() => handleEdit(treatment)}
                                    >
                                        <td className="py-5 px-8 font-black text-foreground group-hover:text-primary transition-colors tracking-tight">{treatment.player?.name}</td>
                                        <td className="py-5 px-8">
                                            <div className="flex flex-col gap-1.5">
                                                <span className={`text-[8px] font-black uppercase tracking-[0.2em] w-fit px-2 py-0.5 rounded-lg border ${treatment.treatment_type === 'lesion' ? 'bg-red-500/10 text-red-600 border-red-500/20' : 'bg-primary/10 text-primary border-primary/20'}`}>
                                                    {treatment.treatment_type === 'lesion' ? t('treatments.types.injury') : t('treatments.types.preventive')}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm text-foreground font-black tracking-tight opacity-80">{treatment.technique}</span>
                                                    {treatment.treatment_type === 'lesion' && (() => {
                                                        const p = getPhaseForDate(treatment.treatment_date, treatment.injury_id);
                                                        if (!p) return null;

                                                        return (
                                                            <span className="text-[9px] font-bold uppercase" style={{ color: p.color }}>
                                                                • {p.name}
                                                            </span>
                                                        );
                                                    })()}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-5 px-8">
                                            <span className="text-[10px] font-black uppercase tracking-widest opacity-60 italic">{treatment.body_zone}</span>
                                        </td>
                                        <td className="py-5 px-8">
                                            <div className="text-xs font-black text-foreground uppercase tracking-tight">
                                                {mounted && new Date(treatment.treatment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                                            </div>
                                            <div className="text-[10px] font-black text-muted-foreground opacity-40 uppercase tracking-widest mt-0.5">{formatTime(treatment.treatment_time)}</div>
                                        </td>
                                        <td className="py-5 px-8">
                                            <IntensityBadge intensity={treatment.intensity} />
                                        </td>
                                        <td className="py-5 px-4 text-right">
                                            <button
                                                onClick={(e) => handleDuplicate(e, treatment)}
                                                className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                                                title={t('common.duplicate' as any) || "Duplicar"}
                                            >
                                                <Copy className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan={6} className="py-24 text-center">
                                            <Activity className="w-16 h-16 mx-auto mb-4 text-muted-foreground/10" />
                                            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-40 italic">{t('treatments.list.empty')}</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modals - Moved outside the container */}
            {isReportOpen && <PhysioReport treatments={treatments} onClose={() => setIsReportOpen(false)} />}
            {isModalOpen && (
                <div className="fixed inset-0 z-[200] flex items-start justify-center p-4 pt-10 sm:items-center sm:pt-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setIsModalOpen(false)}>
                    <div className="bg-card text-card-foreground border border-border rounded-[2.5rem] shadow-2xl w-full max-w-2xl flex flex-col relative overflow-hidden max-h-[90vh]" onClick={e => e.stopPropagation()}>
                        <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full -mr-24 -mt-24 blur-3xl pointer-events-none" />

                        <div className="p-8 bg-primary text-white flex justify-between items-center relative z-10 shrink-0">
                            <div className="flex items-center gap-5">
                                <div className="p-3 bg-white/20 backdrop-blur-xl rounded-[1.25rem] shadow-inner">
                                    <Activity className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-[0.25em] text-white/50 mb-1 italic">{t('treatments.form.subtitle')}</p>
                                    <h2 className="text-xl font-black tracking-tight uppercase tracking-widest">{editingTreatment ? t('treatments.form.title_edit') : t('treatments.form.title_new')}</h2>
                                </div>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-2xl transition-all active:scale-95 shadow-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-8 overflow-y-auto flex-1 custom-scrollbar relative z-10">
                            <TreatmentForm
                                activeInjuries={activeInjuries}
                                staffList={staffList}
                                onSuccess={() => setIsModalOpen(false)}
                                initialDate={initialDate}
                                initialData={editingTreatment}
                                readOnly={false}
                            />
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}
