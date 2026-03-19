'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Users, Printer, X, Calendar as CalendarIcon, Activity, UploadCloud, ChevronDown, History } from 'lucide-react'
import Image from 'next/image'
import PlayerCard from '@/components/PlayerCard'
import PlayerImportModal from '@/components/PlayerImportModal'
import { usePermissions } from '@/hooks/usePermissions'
import { PermissionGate } from '@/components/PermissionGate'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import { usePlan } from '@/hooks/usePlan'
import PlanLimitModal from '@/components/PlanLimitModal'

interface Player {
    id: string
    name: string
    number: number | null
    position: string | null
    photo_url: string | null
    status: string
    user_id: string
}

interface PlayersPageClientProps {
    initialPlayers: Player[]
    incidents?: any[] // Active incidents
    activeInjuries?: any[] // Active injuries with clearance date
    wellness?: any[] // Today's wellness
}

export default function PlayersPageClient({ initialPlayers, incidents = [], activeInjuries = [], wellness = [] }: PlayersPageClientProps) {
    const supabase = createClient()
    const router = useRouter()
    const { t, language } = useI18n()
    const { organization, organizationId } = useCurrentOrganization()
    const { isAdmin, isMedico, isOwner, canUpdate } = usePermissions()
    const { plan, limits, isAtLimit } = usePlan()
    const canEditAvailability = isAdmin || isMedico || isOwner
    const [filter, setFilter] = useState<'all' | 'green' | 'red'>('all')
    const [sortBy, setSortBy] = useState<'number' | 'position' | 'alphabetical'>('number')
    const [showImportModal, setShowImportModal] = useState(false)
    const [showAvailabilityModal, setShowAvailabilityModal] = useState(false)
    const [showLimitModal, setShowLimitModal] = useState(false)
    const [selectedDate, setSelectedDate] = useState(new Date().toLocaleDateString('en-CA'))
    const [availabilities, setAvailabilities] = useState<Record<string, { status: string, observations: string }>>({})
    const [mounted, setMounted] = useState(false)
    const [showHistoryView, setShowHistoryView] = useState(false)
    const [availableDates, setAvailableDates] = useState<string[]>([])

    useEffect(() => {
        setMounted(true)
    }, [])

    useEffect(() => {
        if (showAvailabilityModal && organizationId) {
            fetchAvailabilities()
            fetchAvailableDates()
        }
    }, [showAvailabilityModal, selectedDate, organizationId])

    const fetchAvailableDates = async () => {
        if (!organizationId) return
        const { data } = await supabase
            .from('daily_availability')
            .select('report_date')
            .eq('organization_id', organizationId)
            .order('report_date', { ascending: false })

        if (data) {
            const uniqueDates = Array.from(new Set(data.map(d => d.report_date)))
            setAvailableDates(uniqueDates)
        }
    }

    const fetchAvailabilities = async () => {
        const { data } = await supabase
            .from('daily_availability')
            .select('*')
            .eq('report_date', selectedDate)
            .eq('organization_id', organizationId)

        const map: Record<string, { status: string, observations: string }> = {}
        data?.forEach(d => {
            map[d.player_id] = {
                status: d.manual_status,
                observations: d.observations || ''
            }
        })
        setAvailabilities(map)
    }

    const saveAvailability = async (playerId: string, status: string, observations?: string) => {
        if (!canEditAvailability) return

        const current = availabilities[playerId]
        const newStatus = status || (current?.status ?? 'disponible')
        const newObs = observations !== undefined ? observations : (current?.observations ?? '')

        setAvailabilities(prev => ({
            ...prev,
            [playerId]: { status: newStatus, observations: newObs }
        }))

        try {
            await supabase.from('daily_availability').upsert({
                player_id: playerId,
                report_date: selectedDate,
                manual_status: newStatus,
                observations: newObs,
                organization_id: organizationId,
                updated_at: new Date().toISOString()
            }, { onConflict: 'player_id, report_date' })
        } catch (error) {
            console.error('Error saving availability:', error)
        }
    }

    const getStatusGroup = (player: Player) => {
        const playerActiveInjury = activeInjuries.find(i => i.player_id === player.id)
        if (!playerActiveInjury || playerActiveInjury.competitive_discharge_date) {
            return 'green'
        }
        return 'red'
    }

    const getPositionRank = (pos: string | null) => {
        if (!pos) return 99
        const p = pos.toLowerCase()
        if (p.includes('por') || p.includes('gk')) return 1
        if (p.includes('def') || p.includes('lat') || p.includes('cen') || p.includes('ld') || p.includes('li')) return 2
        if (p.includes('mid') || p.includes('cen') || p.includes('int') || p.includes('mcd') || p.includes('mco')) return 3
        if (p.includes('del') || p.includes('ext') || p.includes('dc')) return 4
        return 5
    }

    const sortedPlayers = [...initialPlayers]
        .filter(p => filter === 'all' || getStatusGroup(p) === filter)
        .sort((a, b) => {
            if (sortBy === 'number') return (a.number || 99) - (b.number || 99)
            if (sortBy === 'alphabetical') return a.name.localeCompare(b.name)
            if (sortBy === 'position') {
                const rankA = getPositionRank(a.position)
                const rankB = getPositionRank(b.position)
                if (rankA !== rankB) return rankA - rankB
                return (a.number || 99) - (b.number || 99)
            }
            return 0
        })

    const counts = {
        green: initialPlayers.filter(p => getStatusGroup(p) === 'green').length,
        red: initialPlayers.filter(p => getStatusGroup(p) === 'red').length
    }

    return (
        <div className="space-y-8 animate-fade-in pb-12">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-6 glass p-8 rounded-[2.5rem] shadow-xl border-white/20 dark:border-white/5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />

                <div className="relative z-10">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-xl">
                            <Users className="text-primary w-6 h-6" />
                        </div>
                        <h1 className="text-3xl font-black text-foreground tracking-tight">{t('players.list_title')}</h1>
                    </div>
                    <p className="text-muted-foreground text-sm font-medium mt-1 ml-11 opacity-80">
                        {t('players.subtitle').replace('{count}', initialPlayers.length.toString())}
                    </p>
                </div>

                <div className="relative z-10">
                    <PermissionGate resource="players" action="create">
                        <div className="flex gap-4">
                            <button
                                onClick={() => setShowImportModal(true)}
                                className="inline-flex items-center gap-2 px-6 py-3.5 bg-white/50 dark:bg-zinc-800/50 backdrop-blur-md text-foreground border border-white/20 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-white/80 dark:hover:bg-zinc-800 transition-all shadow-sm active:scale-95"
                            >
                                <UploadCloud className="h-5 w-5" />
                                Importar CSV
                            </button>

                            <button
                                onClick={() => {
                                    if (isAtLimit('players')) {
                                        setShowLimitModal(true)
                                    } else {
                                        router.push('/players/new')
                                    }
                                }}
                                className="inline-flex items-center gap-2 px-8 py-3.5 bg-primary hover:bg-primary text-white rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-widest"
                            >
                                <Plus className="h-5 w-5" />
                                {t('players.new_player')}
                            </button>
                        </div>
                    </PermissionGate>
                </div>
            </div>

            {/* Filters Row */}
            <div className="flex flex-wrap items-center justify-between gap-6 px-2">
                <div className="flex flex-wrap items-center gap-4 bg-muted/30 p-2 rounded-[2rem] border border-border/50 shadow-inner">
                    <button
                        className={`px-6 py-3 rounded-2xl transition-all duration-300 flex items-center gap-3 text-xs font-black uppercase tracking-widest ${filter === 'green'
                            ? 'bg-emerald-500 text-white shadow-xl shadow-emerald-500/20 scale-105'
                            : 'text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-600'
                            }`}
                        onClick={() => setFilter(filter === 'green' ? 'all' : 'green')}
                    >
                        <div className={`w-2.5 h-2.5 rounded-full ${filter === 'green' ? 'bg-white shadow-[0_0_8px_white]' : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'}`} />
                        {t('players.available')}
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] ml-1 ${filter === 'green' ? 'bg-white/20 text-white' : 'bg-emerald-500/10 text-emerald-600'}`}>
                            {counts.green}
                        </span>
                    </button>

                    <button
                        className={`px-6 py-3 rounded-2xl transition-all duration-300 flex items-center gap-3 text-xs font-black uppercase tracking-widest ${filter === 'red'
                            ? 'bg-rose-500 text-white shadow-xl shadow-rose-500/20 scale-105'
                            : 'text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600'
                            }`}
                        onClick={() => setFilter(filter === 'red' ? 'all' : 'red')}
                    >
                        <div className={`w-2.5 h-2.5 rounded-full ${filter === 'red' ? 'bg-white shadow-[0_0_8px_white]' : 'bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'}`} />
                        {t('players.injured')}
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] ml-1 ${filter === 'red' ? 'bg-white/20 text-white' : 'bg-rose-500/10 text-rose-600'}`}>
                            {counts.red}
                        </span>
                    </button>

                    <div className="h-6 w-[1px] bg-border/50 mx-1" />

                    <button
                        onClick={() => setShowAvailabilityModal(true)}
                        className="p-3 rounded-2xl bg-white/80 dark:bg-zinc-800/80 backdrop-blur-md text-amber-500 border border-white/20 shadow-sm hover:scale-110 active:scale-95 transition-all overflow-hidden group"
                        title={t('players.availability_report')}
                    >
                        <div className="flex items-center gap-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_4px_rgba(16,185,129,0.5)]" />
                            <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_4px_rgba(245,158,11,0.5)]" />
                            <div className="w-1.5 h-1.5 rounded-full bg-rose-500 shadow-[0_0_4px_rgba(239,68,68,0.5)]" />
                        </div>
                    </button>

                    {filter !== 'all' && (
                        <button
                            onClick={() => setFilter('all')}
                            className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground hover:text-primary px-4 transition-all"
                        >
                            {t('players.see_all')}
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-3 bg-muted/30 p-2 rounded-[2rem] border border-border/50 shadow-inner">
                    <span className="text-[10px] font-black uppercase text-muted-foreground tracking-[0.2em] border-r border-border/50 px-4 opacity-40 italic">{t('common.sort_by')}</span>
                    <div className="flex gap-2 pr-2">
                        {['number', 'position', 'alphabetical'].map((sort) => (
                            <button
                                key={sort}
                                onClick={() => setSortBy(sort as any)}
                                className={`text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl transition-all duration-300 ${sortBy === sort ? 'bg-white dark:bg-zinc-800 text-primary shadow-lg scale-105' : 'text-muted-foreground hover:text-foreground opacity-60'}`}
                            >
                                {t(`players.sort_${sort}` as any)}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Players Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
                {(() => {
                    const todayStr = new Date().toLocaleDateString('en-CA')
                    const wellnessMap: Record<string, any> = {}
                    wellness.forEach(w => {
                        if (w.log_date === todayStr) wellnessMap[w.player_id] = w
                    })

                    const incidentsMap: Record<string, any[]> = {}
                    incidents.forEach(i => {
                        if (new Date(i.created_at).toLocaleDateString('en-CA') === todayStr) {
                            if (!incidentsMap[i.player_id]) incidentsMap[i.player_id] = []
                            incidentsMap[i.player_id].push(i)
                        }
                    })

                    return sortedPlayers.map((p) => (
                        <PlayerCard
                            key={p.id}
                            player={{ ...p, status: getStatusGroup(p) === 'green' ? 'disponible' : 'lesionado' }}
                            activeIncidents={incidentsMap[p.id] || []}
                            todayWellness={wellnessMap[p.id]}
                        />
                    ))
                })()}
            </div>

            {/* Empty State */}
            {sortedPlayers.length === 0 && (
                <div className="text-center py-24 bg-card/60 backdrop-blur-sm rounded-[2.5rem] border border-dashed border-border shadow-xl flex flex-col items-center">
                    <Activity className="w-20 h-20 text-muted-foreground/10 mb-6" />
                    <p className="text-xl font-black uppercase tracking-widest opacity-40">{t('players.empty_state_title')}</p>
                    <button
                        onClick={() => setFilter('all')}
                        className="mt-6 px-8 py-3.5 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20 hover:scale-105 transition-all"
                    >
                        {t('players.empty_state_action')}
                    </button>
                </div>
            )}

            {/* --- AVAILABILITY MODAL --- */}
            {showAvailabilityModal && (
                <div id="availability-report-id" className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in print:p-0 print:static print:bg-white print:block">
                    <div className="bg-background dark:bg-zinc-950 w-full max-w-6xl max-h-[92vh] rounded-[2.5rem] shadow-[0_30px_90px_rgba(0,0,0,0.3)] flex flex-col overflow-hidden border border-white/10 print:shadow-none print:border-none print:max-h-none print:rounded-none print:w-full print:overflow-visible print:block">

                        {/* Modal Header */}
                        <div className="p-8 border-b border-border/50 bg-muted/20 flex items-center gap-6 print:bg-white print:border-b-2 print:border-black print:p-0 print:pb-4 print:mb-8">
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-1">
                                    <div className="p-2 bg-primary/10 rounded-xl print:hidden">
                                        <Activity className="w-5 h-5 text-primary" />
                                    </div>
                                    <h1 className="text-2xl font-black tracking-tight text-foreground uppercase print:text-[18px] print:text-black print:leading-tight">{t('players.training_availability')}</h1>
                                </div>
                                <div className="flex items-center gap-2 ml-1">
                                    <CalendarIcon className="w-4 h-4 text-primary/50 print:text-black print:w-3.5 print:h-3.5" />
                                    <input
                                        type="date"
                                        value={selectedDate}
                                        onChange={(e) => setSelectedDate(e.target.value)}
                                        className="bg-primary/5 border border-primary/10 rounded-lg px-3 py-1 text-xs font-black text-primary outline-none focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer print:hidden"
                                    />
                                    <span className="hidden print:inline text-sm font-black text-black capitalize">
                                        {mounted && new Date(selectedDate + 'T12:00:00').toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })}
                                    </span>
                                </div>
                            </div>

                            {/* Club Info */}
                            <div className="flex items-center gap-4 text-right shrink-0">
                                <div className="flex flex-col justify-center">
                                    <p className="text-lg font-black text-foreground print:text-[14px] print:text-black uppercase leading-tight max-w-[300px] tracking-tight">{organization?.name || 'MedSoccer Pro'}</p>
                                    <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.2em] mt-1.5 opacity-40 italic">{t('players.availability_report_uc')}</p>
                                </div>
                                <div className="w-20 h-20 bg-white rounded-3xl p-3 shadow-inner border border-white/10 relative print:w-16 print:h-16">
                                    {organization?.logo_url ? (
                                        <Image src={organization.logo_url} alt="Logo" fill className="object-contain p-2" priority />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-primary/20"><Users className="w-8 h-8" /></div>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-3 print:hidden ml-6">
                                <button
                                    onClick={() => setShowHistoryView(!showHistoryView)}
                                    className={`flex items-center gap-3 px-6 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${showHistoryView
                                        ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20'
                                        : 'bg-white/50 dark:bg-zinc-800/50 text-foreground border border-white/20 hover:bg-white/80 dark:hover:bg-zinc-800'
                                        }`}
                                >
                                    <History className="w-4 h-4" />
                                    {showHistoryView ? 'Cerrar Historial' : 'Historial'}
                                </button>
                                <button
                                    onClick={() => window.print()}
                                    className="flex items-center gap-3 px-8 py-3.5 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20 hover:scale-105 active:scale-95 transition-all"
                                >
                                    <Printer className="w-4 h-4" />
                                    {t('common.print')}
                                </button>
                                <button
                                    onClick={() => setShowAvailabilityModal(false)}
                                    className="p-3 bg-muted hover:bg-muted/80 text-foreground rounded-2xl transition-all active:scale-95"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar print:overflow-visible print:p-0">
                            {showHistoryView ? (
                                <div className="space-y-6 animate-in fade-in slide-in-from-top-4 duration-500">
                                    <div className="flex items-center gap-3 mb-4">
                                        <History className="text-amber-500 w-6 h-6" />
                                        <h3 className="text-lg font-black uppercase tracking-widest text-foreground">Seleccionar Fecha del Historial</h3>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                                        {availableDates.map(date => (
                                            <button
                                                key={date}
                                                onClick={() => {
                                                    setSelectedDate(date)
                                                    setShowHistoryView(false)
                                                }}
                                                className={`p-4 rounded-2xl border transition-all flex flex-col items-center gap-2 group ${selectedDate === date
                                                    ? 'bg-primary text-white border-primary shadow-lg scale-105'
                                                    : 'bg-muted/30 border-border hover:border-primary/50 hover:bg-muted/50'
                                                    }`}
                                            >
                                                <CalendarIcon className={`w-5 h-5 ${selectedDate === date ? 'text-white' : 'text-primary/40 group-hover:text-primary'} transition-colors`} />
                                                <span className="text-[10px] font-black uppercase tracking-widest">
                                                    {new Date(date + 'T12:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}
                                                </span>
                                                <span className="text-[10px] opacity-40 font-bold">{date.split('-')[0]}</span>
                                            </button>
                                        ))}
                                        {availableDates.length === 0 && (
                                            <div className="col-span-full py-12 text-center text-muted-foreground italic">
                                                No hay registros históricos todavía.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 gap-3 print:gap-1.5">
                                    {initialPlayers
                                        .map(p => {
                                            const dbAvail = availabilities[p.id];
                                            const defaultStatus = getStatusGroup(p) === 'red' ? 'lesionado' : 'disponible';
                                            return { ...p, avail: dbAvail || { status: defaultStatus, observations: '' } };
                                        })
                                        .sort((a, b) => {
                                            const order = { 'lesionado': 0, 'duda': 1, 'disponible': 2 };
                                            return (order[a.avail.status as keyof typeof order] ?? 3) - (order[b.avail.status as keyof typeof order] ?? 3);
                                        })
                                        .map((player) => {
                                            const avail = player.avail
                                            const statusColors = {
                                                'lesionado': 'bg-rose-500 text-white shadow-rose-500/20',
                                                'duda': 'bg-amber-500 text-white shadow-amber-500/20',
                                                'disponible': 'bg-emerald-500 text-white shadow-emerald-500/20'
                                            }
                                            const rowStyles = avail.status === 'lesionado' ? 'bg-rose-500/5 border-rose-500/10' : avail.status === 'duda' ? 'bg-amber-500/5 border-amber-500/10' : 'bg-emerald-500/5 border-emerald-500/10'

                                            let statusLabel = avail.status === 'lesionado' ? t('players.not_available') : avail.status === 'disponible' ? t('players.available') : t('players.doubt');

                                            return (
                                                <div key={player.id} className={`group flex items-center gap-6 p-4 rounded-2xl border transition-all duration-300 print:border-b print:border-gray-200 print:rounded-none print:bg-white print:py-2 print:px-0 ${rowStyles} print:bg-transparent shadow-sm`}>
                                                    <div className="flex items-center gap-4 min-w-[220px] shrink-0 print:min-w-[180px]">
                                                        <div className="w-12 h-12 rounded-full border-2 border-white dark:border-zinc-800 shadow-lg overflow-hidden shrink-0 print:w-10 print:h-10">
                                                            {player.photo_url ? (
                                                                <img src={player.photo_url} alt={player.name} className="object-cover w-full h-full" />
                                                            ) : (
                                                                <div className="w-full h-full bg-muted flex items-center justify-center text-sm font-black text-muted-foreground opacity-30">{player.name.charAt(0)}</div>
                                                            )}
                                                        </div>
                                                        <div className="flex flex-col min-w-0">
                                                            <span className="font-black text-foreground text-sm tracking-tight leading-tight truncate print:text-[12px] print:text-black">{player.name}</span>
                                                            <span className="text-[10px] text-muted-foreground uppercase font-black tracking-[0.2em] opacity-40 mt-1 truncate print:text-[9px] print:text-gray-500">{player.position}</span>
                                                        </div>
                                                    </div>

                                                    <div className="w-[160px] flex justify-center items-center shrink-0 print:w-[100px]">
                                                        <button
                                                            disabled={!canEditAvailability}
                                                            onClick={() => {
                                                                const cycle = ['disponible', 'duda', 'lesionado']
                                                                const next = cycle[(cycle.indexOf(avail.status) + 1) % cycle.length]
                                                                saveAvailability(player.id, next)
                                                            }}
                                                            className={`inline-flex items-center justify-center gap-2 px-6 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase shadow-lg transition-all duration-300 print:border print:shadow-none print:text-[8px] print:px-2 print:py-1 print:w-full ${statusColors[avail.status as keyof typeof statusColors]}
                                                            ${canEditAvailability && !window.matchMedia('print').matches ? 'cursor-pointer hover:scale-110 active:scale-95' : 'cursor-default'}
                                                        `}
                                                        >
                                                            <div className={`w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_white] ${avail.status === 'duda' ? 'animate-pulse' : ''}`} />
                                                            <span className="whitespace-nowrap">{statusLabel}</span>
                                                        </button>
                                                    </div>

                                                    <div className="flex-1 min-w-0">
                                                        <input
                                                            type="text"
                                                            disabled={!canEditAvailability}
                                                            placeholder={t('players.no_observations_placeholder')}
                                                            className="w-full bg-white/50 dark:bg-zinc-900/50 border border-border/50 rounded-xl px-5 py-2.5 text-xs text-foreground font-medium focus:ring-2 focus:ring-primary/20 outline-none transition-all print:hidden hover:border-primary/30"
                                                            value={availabilities[player.id]?.observations || ''}
                                                            onChange={(e) => setAvailabilities(prev => ({ ...prev, [player.id]: { ...prev[player.id], observations: e.target.value } }))}
                                                            onBlur={(e) => saveAvailability(player.id, avail.status, e.target.value)}
                                                        />
                                                        <div className="hidden print:block text-[11px] text-black font-medium leading-relaxed pl-5 border-l-2 border-gray-100 min-h-[1.5rem] italic">
                                                            {avail.observations || '-'}
                                                        </div>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                </div>
                            )}
                        </div>

                        {/* Print Only Footer */}
                        <div className="hidden print:block p-10 mt-6 border-t-[3px] border-black bg-slate-50">
                            <div className="flex justify-between items-end">
                                <div className="space-y-16">
                                    <p className="text-sm font-black text-black uppercase tracking-widest italic">{t('players.medical_signature')}</p>
                                    <div className="w-80 h-[2px] bg-black" />
                                </div>
                                <div className="text-right">
                                    <p className="text-xs font-black text-black uppercase tracking-widest leading-loose">{t('players.official_report')}</p>
                                    <p className="text-[10px] text-gray-400 italic mt-2">{t('players.confidential_footer')}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Plan Limit Modal */}
            <PlanLimitModal
                isOpen={showLimitModal}
                onClose={() => setShowLimitModal(false)}
                type="players"
                currentPlan={plan}
                currentLimit={limits.maxPlayers}
            />

            {showImportModal && (
                <PlayerImportModal
                    onClose={() => setShowImportModal(false)}
                    onSuccess={() => {
                        setShowImportModal(false)
                        router.refresh()
                    }}
                />
            )}

            <style jsx global>{`
                @media print {
                    @page { size: A4 portrait; margin: 0; }
                    body { visibility: hidden !important; background: white !important; }
                    #availability-report-id, #availability-report-id * { visibility: visible !important; }
                    #availability-report-id { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; height: auto !important; margin: 0 !important; padding: 0 !important; }
                    .print\\:hidden { display: none !important; }
                    .print\\:block { display: block !important; }
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                }
            `}</style>
        </div>
    )
}
