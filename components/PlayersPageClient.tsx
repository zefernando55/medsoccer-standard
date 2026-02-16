'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Users, FileText, Printer, X, Calendar as CalendarIcon, Check, ChevronDown, Activity, UploadCloud } from 'lucide-react'
import Image from 'next/image'
import PlayerCard from '@/components/PlayerCard'
import PlayerImportModal from '@/components/PlayerImportModal'
import { usePermissions } from '@/hooks/usePermissions'
import { PermissionGate } from '@/components/PermissionGate'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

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
    const { t } = useI18n()
    const { organization, organizationId, loading: orgLoading } = useCurrentOrganization()
    const { isAdmin, isMedico, isOwner, canCreate, canUpdate, role: userRole, loading: permissionsLoading } = usePermissions()
    const canEditAvailability = isAdmin || isMedico || isOwner
    const [filter, setFilter] = useState<'all' | 'green' | 'red'>('all')
    const [sortBy, setSortBy] = useState<'number' | 'position' | 'alphabetical'>('number')
    const [showImportModal, setShowImportModal] = useState(false)

    // ... (rest of states remain same)

    // ... (rest of states remain same)

    const [showAvailabilityModal, setShowAvailabilityModal] = useState(false)
    const [selectedDate, setSelectedDate] = useState(new Date().toLocaleDateString('en-CA'))
    const [availabilities, setAvailabilities] = useState<Record<string, { status: string, observations: string }>>({})

    // ... (effects and fetch functions remain same)

    useEffect(() => {
        if (showAvailabilityModal && organizationId) {
            fetchAvailabilities()
        }
    }, [showAvailabilityModal, selectedDate, organizationId])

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

    const handlePrint = () => {
        window.print()
    }

    // Helper to categorize status based on new user rules
    const getStatusGroup = (player: Player) => {
        const playerActiveInjury = activeInjuries.find(i => i.player_id === player.id)

        // Disponible if no active injury OR has injury with valid competitive discharge date
        if (!playerActiveInjury || playerActiveInjury.competitive_discharge_date) {
            return 'green'
        }

        // Otherwise Lesionado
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
        .filter(p => {
            if (filter === 'all') return true
            return getStatusGroup(p) === filter
        })
        .sort((a, b) => {
            if (sortBy === 'number') {
                return (a.number || 99) - (b.number || 99)
            }
            if (sortBy === 'alphabetical') {
                return a.name.localeCompare(b.name)
            }
            if (sortBy === 'position') {
                const rankA = getPositionRank(a.position)
                const rankB = getPositionRank(b.position)
                if (rankA !== rankB) return rankA - rankB
                return (a.number || 99) - (b.number || 99)
            }
            return 0
        })

    const filteredPlayers = sortedPlayers

    const counts = {
        green: initialPlayers.filter(p => getStatusGroup(p) === 'green').length,
        red: initialPlayers.filter(p => getStatusGroup(p) === 'red').length
    }

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-foreground uppercase tracking-tight">{t('players.list_title')}</h1>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        {t('players.subtitle').replace('{count}', initialPlayers.length.toString())}
                    </p>
                </div>

                <PermissionGate resource="players" action="create">
                    <div className="flex gap-3">
                        <button
                            onClick={() => setShowImportModal(true)}
                            className="inline-flex items-center gap-2 px-5 py-3 bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-zinc-800 rounded-xl font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all shadow-sm hover:shadow active:scale-95"
                        >
                            <UploadCloud className="h-5 w-5" />
                            Importar CSV
                        </button>

                        <Link
                            href="/players/new"
                            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-all shadow-lg hover:shadow-xl hover:scale-105 active:scale-95"
                        >
                            <Plus className="h-5 w-5" />
                            {t('players.new_player')}
                        </Link>
                    </div>
                </PermissionGate>
            </div>

            {/* Filters (Traffic Light) & Traffic Light Report Icon */}
            <div className="flex flex-wrap items-center gap-3">
                <button
                    className={`px-4 py-2 rounded-full border transition-all flex items-center gap-2 font-medium ${filter === 'green'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md scale-105'
                        : 'bg-card text-muted-foreground border-border hover:bg-emerald-500/5 hover:border-emerald-500/30'
                        }`}
                    onClick={() => setFilter(filter === 'green' ? 'all' : 'green')}
                >
                    <div className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-800 shadow-sm" />
                    {t('players.available')}
                    <span className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded text-xs ml-1">
                        {counts.green}
                    </span>
                </button>

                <button
                    className={`px-4 py-2 rounded-full border transition-all flex items-center gap-2 font-medium ${filter === 'red'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-md scale-105'
                        : 'bg-card text-muted-foreground border-border hover:bg-rose-500/5 hover:border-rose-500/30'
                        }`}
                    onClick={() => setFilter(filter === 'red' ? 'all' : 'red')}
                >
                    <div className="w-3 h-3 rounded-full bg-rose-500 border-2 border-white dark:border-zinc-800 shadow-sm" />
                    {t('players.injured')}
                    <span className="bg-rose-500/20 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 rounded text-xs ml-1">
                        {counts.red}
                    </span>
                </button>

                <div className="h-6 w-[1px] bg-border mx-1" />

                <button
                    onClick={() => setShowAvailabilityModal(true)}
                    className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 border border-amber-500/20 hover:bg-amber-500/20 transition-all shadow-sm group"
                    title={t('players.availability_report')}
                >
                    <div className="flex flex-col gap-0.5 items-center">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        <div className="w-2 h-2 rounded-full bg-amber-500" />
                        <div className="w-2 h-2 rounded-full bg-rose-500" />
                    </div>
                </button>

                {filter !== 'all' && (
                    <button
                        onClick={() => setFilter('all')}
                        className="text-sm text-muted-foreground hover:text-primary underline px-2 transition-colors"
                    >
                        {t('players.see_all')}
                    </button>
                )}

                <div className="flex-1" />

                <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-3 py-1.5 shadow-sm">
                    <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-r border-border pr-3 mr-1">{t('common.sort_by')}</span>
                    <button
                        onClick={() => setSortBy('number')}
                        className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-lg transition-all ${sortBy === 'number' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                        {t('players.sort_number')}
                    </button>
                    <button
                        onClick={() => setSortBy('position')}
                        className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-lg transition-all ${sortBy === 'position' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                        {t('players.sort_position')}
                    </button>
                    <button
                        onClick={() => setSortBy('alphabetical')}
                        className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-lg transition-all ${sortBy === 'alphabetical' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                        {t('players.sort_alphabetical')}
                    </button>
                </div>
            </div>

            {/* Players Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {filteredPlayers.map((p) => {
                    const statusGroup = getStatusGroup(p)
                    const player = {
                        ...p,
                        status: statusGroup === 'green' ? 'disponible' : 'lesionado'
                    }

                    // Filter for TODAY'S data only (Local Time)
                    const todayStr = new Date().toLocaleDateString('en-CA')

                    // Filter incidents created TODAY
                    const playerIncidents = incidents.filter(i => {
                        if (i.player_id !== player.id) return false
                        const incDate = new Date(i.created_at).toLocaleDateString('en-CA')
                        return incDate === todayStr
                    })

                    // Filter wellness for TODAY
                    const playerWellness = wellness.find(w => w.player_id === player.id && w.log_date === todayStr)

                    return (
                        <div key={player.id} className="animate-in fade-in zoom-in duration-300">
                            <PlayerCard
                                player={player as any}
                                activeIncidents={playerIncidents}
                                todayWellness={playerWellness}
                            />
                        </div>
                    )
                })}
            </div>

            {/* Empty State */}
            {filteredPlayers.length === 0 && (
                <div className="text-center py-16 bg-muted/30 rounded-2xl border border-dashed border-border shadow-inner">
                    <Users className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground text-lg">{t('players.empty_state_title')}</p>
                    <button
                        onClick={() => setFilter('all')}
                        className="text-primary hover:text-primary/80 font-bold mt-4 underline transition-all"
                    >
                        {t('players.empty_state_action')}
                    </button>
                </div>
            )}

            {/* --- AVAILABILITY MODAL --- */}
            {showAvailabilityModal && (
                <div id="availability-report-id" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in print:p-0 print:static print:bg-white print:block">
                    <div className="bg-white dark:bg-zinc-950 w-full max-w-6xl max-h-[95vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-border print:shadow-none print:border-none print:max-h-none print:rounded-none print:w-full print:overflow-visible print:block">

                        {/* Modal Header */}
                        <div className="p-6 border-b border-border bg-muted/30 flex items-center gap-4 print:bg-white print:border-b-2 print:border-black print:p-0 print:pb-4 print:mb-6">
                            <div className="flex-1">
                                <h1 className="text-xl font-black tracking-tight text-primary uppercase print:text-[16px] print:text-black print:leading-tight">{t('players.training_availability')}</h1>
                                <div className="flex items-center gap-2 mt-1">
                                    <CalendarIcon className="w-4 h-4 text-muted-foreground print:text-black print:w-3 print:h-3" />
                                    <input
                                        type="date"
                                        value={selectedDate}
                                        onChange={(e) => setSelectedDate(e.target.value)}
                                        className="bg-transparent border-none text-sm font-bold text-muted-foreground outline-none focus:text-primary cursor-pointer print:hidden"
                                    />
                                    <span className="hidden print:inline text-sm font-bold text-black capitalize">
                                        {new Date(selectedDate + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                                    </span>
                                </div>
                            </div>

                            {/* Club Info (Top Right) */}
                            <div className="flex items-center gap-3 text-right shrink-0">
                                <div className="flex flex-col justify-center">
                                    <p className="text-sm font-black text-foreground print:text-[12px] print:text-black uppercase leading-tight max-w-[250px]">{organization?.name || 'MedSoccer Pro'}</p>
                                    <p className="text-[10px] text-muted-foreground font-bold print:text-[8px] print:text-gray-600 mt-0.5">{t('players.availability_report_uc')}</p>
                                </div>
                                {organization?.logo_url ? (
                                    <div className="w-16 h-16 relative print:w-14 print:h-14">
                                        <Image src={organization.logo_url} alt="Logo" fill className="object-contain" priority />
                                    </div>
                                ) : (
                                    <div className="w-16 h-16 p-2 bg-white rounded-xl">
                                        <img src="/logo.png" alt="MedSoccer Pro" className="w-full h-full object-contain" />
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-2 print:hidden ml-4">
                                <button
                                    onClick={handlePrint}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary transition-all shadow-md active:scale-95 whitespace-nowrap"
                                >
                                    <Printer className="w-4 h-4" />
                                    {t('common.print')}
                                </button>
                                <button
                                    onClick={() => setShowAvailabilityModal(false)}
                                    className="p-2 hover:bg-muted rounded-full transition-colors"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>
                        </div>

                        {/* Modal Body - Players List */}
                        <div className="flex-1 overflow-y-auto p-4 scrollbar-hide print:overflow-visible print:p-0">
                            <div className="grid grid-cols-1 gap-1.5 print:gap-1">
                                {initialPlayers
                                    .map(p => {
                                        const dbAvail = availabilities[p.id];
                                        // SI no hay registro para hoy, el estado por defecto viene de su ficha médica (getStatusGroup)
                                        const defaultStatus = getStatusGroup(p) === 'red' ? 'lesionado' : 'disponible';

                                        return {
                                            ...p,
                                            avail: dbAvail || {
                                                status: defaultStatus,
                                                observations: ''
                                            }
                                        };
                                    })
                                    .sort((a, b) => {
                                        const order = { 'lesionado': 0, 'duda': 1, 'disponible': 2 };
                                        return (order[a.avail.status as keyof typeof order] ?? 3) - (order[b.avail.status as keyof typeof order] ?? 3);
                                    })
                                    .map((player) => {
                                        const avail = player.avail
                                        const statusColors = {
                                            'lesionado': 'bg-rose-500 text-white border-rose-500/20 print:bg-rose-50 print:text-rose-700 print:border-rose-200',
                                            'duda': 'bg-amber-500 text-white border-amber-500/20 print:bg-amber-50 print:text-amber-700 print:border-amber-200',
                                            'disponible': 'bg-emerald-500 text-white border-emerald-500/20 print:bg-emerald-50 print:text-emerald-700 print:border-emerald-200'
                                        }
                                        const rowBg = avail.status === 'lesionado' ? 'bg-rose-50/50 dark:bg-rose-900/10' : avail.status === 'duda' ? 'bg-amber-50/50 dark:bg-amber-900/10' : 'bg-emerald-50/50 dark:bg-emerald-900/10'

                                        let statusLabel = avail.status
                                        if (avail.status === 'lesionado') statusLabel = t('players.not_available')
                                        else if (avail.status === 'disponible') statusLabel = t('players.available')
                                        else if (avail.status === 'duda') statusLabel = t('players.doubt')

                                        return (
                                            <div key={player.id} className={`group flex items-center gap-4 p-2.5 rounded-xl border border-border/50 transition-all print:border-b print:border-gray-200 print:rounded-none print:bg-white print:py-1 print:px-0 ${rowBg} print:bg-transparent shadow-sm mb-1`}>
                                                {/* Photo & Name */}
                                                <div className="flex items-center gap-3 min-w-[180px] shrink-0 print:min-w-[150px]">
                                                    <div className="w-10 h-10 rounded-full bg-muted overflow-hidden border border-border shrink-0 print:w-8 print:h-8 print:border-gray-200">
                                                        {player.photo_url ? (
                                                            <img src={player.photo_url} alt={player.name} className="object-cover w-full h-full" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-xs font-bold text-muted-foreground">{player.name.charAt(0)}</div>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-col min-w-0">
                                                        <span className="font-bold text-foreground text-sm leading-tight truncate print:text-[12px] print:text-black">{player.name}</span>
                                                        <span className="text-[10px] text-muted-foreground uppercase font-black tracking-widest truncate print:text-[9px] print:text-gray-500">{player.position}</span>
                                                    </div>
                                                </div>

                                                {/* Status Badge */}
                                                <div className="w-[130px] flex justify-center items-center shrink-0 print:w-[80px]">
                                                    <button
                                                        disabled={!canEditAvailability}
                                                        onClick={() => {
                                                            const cycle = ['disponible', 'duda', 'lesionado']
                                                            const next = cycle[(cycle.indexOf(avail.status) + 1) % cycle.length]
                                                            saveAvailability(player.id, next)
                                                        }}
                                                        className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase shadow-sm print:border print:shadow-none print:text-[6px] print:px-1 print:py-0.5 print:w-full print:leading-none ${statusColors[avail.status as keyof typeof statusColors]}
                                                            ${canEditAvailability && !window.matchMedia('print').matches ? 'cursor-pointer hover:scale-105 active:scale-95' : 'cursor-default'}
                                                        `}
                                                    >
                                                        <div className={`w-0.5 h-0.5 rounded-full bg-white print:bg-current ${avail.status === 'duda' ? 'animate-pulse' : ''} shrink-0`} />
                                                        <span className="whitespace-nowrap">
                                                            {statusLabel}
                                                        </span>
                                                    </button>
                                                </div>

                                                {/* Observations */}
                                                <div className="flex-1 min-w-0">
                                                    <textarea
                                                        rows={1}
                                                        disabled={!canEditAvailability}
                                                        placeholder={t('players.no_observations_placeholder')}
                                                        className="w-full bg-muted/40 border border-border rounded-xl px-4 py-2 text-xs text-foreground focus:ring-2 focus:ring-primary/50/20 outline-none transition-all resize-none min-h-[40px] print:hidden"
                                                        value={avail.observations}
                                                        onChange={(e) => {
                                                            const val = e.target.value
                                                            setAvailabilities(prev => ({
                                                                ...prev,
                                                                [player.id]: { ...prev[player.id], observations: val }
                                                            }))
                                                        }}
                                                        onBlur={(e) => saveAvailability(player.id, avail.status, e.target.value)}
                                                    />
                                                    <div className="hidden print:block text-[10px] text-black font-medium leading-tight pl-3 border-l-2 border-gray-100 min-h-[1.2rem]">
                                                        {avail.observations || '-'}
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}
                            </div>
                        </div>

                        {/* Print Only Footer */}
                        <div className="hidden print:block pt-8 mt-4 border-t-2 border-black">
                            <div className="flex justify-between items-end">
                                <div>
                                    <p className="text-xs font-black text-black uppercase mb-12 italic">{t('players.medical_signature')}</p>
                                    <div className="w-64 h-[2px] bg-black" />
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">{t('players.official_report')}</p>
                                    <p className="text-[9px] text-gray-300 italic">{t('players.confidential_footer')}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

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
                    @page { size: A4 portrait; margin: 15mm 10mm; }
                    
                    /* Resetear todo excepto el informe */
                    body { 
                        visibility: hidden !important; 
                        background: white !important;
                        overflow: visible !important;
                    }
                    
                    #availability-report-id, 
                    #availability-report-id *,
                    #availability-report-id *::before,
                    #availability-report-id *::after {
                        visibility: visible !important;
                    }
                    
                    #availability-report-id {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        height: auto !important;
                        display: block !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: white !important;
                    }

                    /* Forzar estilos de impresión */
                    .print\\:hidden { display: none !important; }
                    .print\\:block { display: block !important; }
                    .print\\:inline { display: inline !important; }
                    
                    /* Limpiar estilos de pantalla */
                    .bg-card, .bg-muted\\/30, .bg-muted\\/40 { background: white !important; }
                    .border-border { border: none !important; }
                    .rounded-2xl { border-radius: 0 !important; }
                    .shadow-2xl { box-shadow: none !important; }
                    
                    /* Calidad de impresión */
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    img { max-width: 100%; height: auto; }
                }
            `}</style>
        </div>
    )
}
