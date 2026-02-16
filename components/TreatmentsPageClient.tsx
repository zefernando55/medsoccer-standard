'use client'

import { useState, useEffect } from 'react'
import { Plus, Filter, X, Activity, Calendar } from 'lucide-react'
import Image from 'next/image'
import TreatmentForm from './TreatmentForm'
import TreatmentCalendar from './TreatmentCalendar'
import { formatTime } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'
import { PermissionGate } from '@/components/PermissionGate'
import PhysioReport from '@/components/physiotherapy/PhysioReport'
import { useI18n } from '@/lib/i18n/I18nContext'

interface TreatmentsPageClientProps {
    treatments: any[]
    activeInjuries: any[]
    players: any[]
}

export default function TreatmentsPageClient({ treatments, activeInjuries, players }: TreatmentsPageClientProps) {
    const { t } = useI18n()
    const [filter, setFilter] = useState<'day' | 'week' | 'month' | 'all'>('week')
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
    const [selectedPhysioId, setSelectedPhysioId] = useState<string | null>(null)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [isReportOpen, setIsReportOpen] = useState(false)
    const [editingTreatment, setEditingTreatment] = useState<any>(null)
    const [initialDate, setInitialDate] = useState<string | undefined>(undefined)
    const [staffList, setStaffList] = useState<any[]>([])

    const supabase = createClient()

    useEffect(() => {
        loadStaff()
    }, [])

    const loadStaff = async () => {
        try {
            console.log('Loading staff list...')
            const { data, error } = await supabase
                .from('staff')
                .select('id, first_name, last_name, role, photo_url')
                .eq('active', true)
                .order('first_name')

            if (error) {
                console.error('Error loading staff:', error)
                return
            }

            console.log('Staff loaded:', data?.length || 0, 'records')
            if (data) setStaffList(data)
        } catch (err) {
            console.error('Unexpected error loading staff:', err)
        }
    }

    // --- Filter Logic ---
    const getFilteredTreatments = () => {
        const now = new Date()
        const todayStr = now.toISOString().split('T')[0]

        return treatments.filter(t => {
            const matchesPlayer = !selectedPlayerId || t.player_id === selectedPlayerId;
            if (!matchesPlayer) return false;

            const matchesPhysio = !selectedPhysioId || t.staff_id === selectedPhysioId || t.fisio_id === selectedPhysioId;
            if (!matchesPhysio) return false;

            const tDate = new Date(t.treatment_date)
            const tDateStr = t.treatment_date.split('T')[0] // Assuming YYYY-MM-DD

            if (filter === 'day') {
                return tDateStr === todayStr
            }
            if (filter === 'week') {
                const oneWeekAgo = new Date()
                oneWeekAgo.setDate(now.getDate() - 7)
                return tDate >= oneWeekAgo
            }
            if (filter === 'month') {
                return tDate.getMonth() === now.getMonth() && tDate.getFullYear() === now.getFullYear()
            }
            return true
        })
    }

    const filteredData = getFilteredTreatments()

    // --- Chart Data Preparation ---
    const getBarData = () => {
        const counts: Record<string, number> = {}
        filteredData.forEach(t => {
            const date = new Date(t.treatment_date)
            let key = ''
            if (filter === 'all' || filter === 'month') {
                key = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
            } else {
                key = date.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })
            }
            counts[key] = (counts[key] || 0) + 1
        })
        return Object.entries(counts).map(([name, value]) => ({ name, value }))
    }
    const barData = getBarData()

    // 2. Zone Distribution (Pie)
    const getZoneData = () => {
        const counts: Record<string, number> = {}
        filteredData.forEach(t => {
            const zone = t.body_zone || 'General'
            counts[zone] = (counts[zone] || 0) + 1
        })
        return Object.entries(counts)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 5) // Top 5
    }
    const pieData = getZoneData()
    const PIE_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']

    // --- Formatters ---
    const IntensityBadge = ({ intensity }: { intensity: string }) => {
        const colors = { baja: 'bg-emerald-500/10 text-emerald-500', media: 'bg-yellow-500/10 text-yellow-500', alta: 'bg-red-500/10 text-red-500' }
        return <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${colors[intensity as keyof typeof colors] || 'bg-muted'}`}>{intensity}</span>
    }

    // --- Handlers ---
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


    // --- Alerts Logic ---
    const alerts = (() => {
        const result: Array<{ type: 'warning' | 'info'; message: string }> = []

        // Rule 1: > 4 players treated for same zone
        const zonePlayerCounts: Record<string, Set<string>> = {}
        filteredData.forEach(t => {
            const zone = t.body_zone
            if (!zone) return
            if (!zonePlayerCounts[zone]) zonePlayerCounts[zone] = new Set()
            zonePlayerCounts[zone].add(t.player_id)
        })

        Object.entries(zonePlayerCounts).forEach(([zone, pSet]) => {
            if (pSet.size > 4) {
                result.push({
                    type: 'warning',
                    message: `${t('common.alert') || 'Alerta'}: >4 tratados de ${zone} (${pSet.size})`
                })
            }
        })

        // Rule 2: Player treated for same zone 3+ days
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
            const playerName = player ? player.name.split(' ')[0] : 'Unknown'

            Object.entries(zones).forEach(([zone, days]) => {
                if (days.size >= 3) {
                    result.push({
                        type: 'info',
                        message: `${playerName}: ${days.size} días con ${zone}`
                    })
                }
            })
        })

        return result
    })()

    return (
        <div className="space-y-8 animate-fade-in pb-10">

            {/* Header & Filter */}
            <div className="flex flex-col gap-4">
                {/* Title and New Button */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-foreground">{t('treatments.page_title')}</h1>
                        <p className="text-muted-foreground mt-1">{t('treatments.subtitle')}</p>
                    </div>

                    <PermissionGate resource="treatments" action="create">
                        <button
                            onClick={() => handleAdd()}
                            className="flex items-center gap-2 bg-primary hover:bg-primary text-white px-8 py-3.5 h-14 rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-semibold text-lg"
                        >
                            <Plus className="w-6 h-6" />
                            <span className="hidden sm:inline">{t('treatments.list.new_record')}</span>
                        </button>
                    </PermissionGate>
                </div>

                {/* Centered Filters */}
                <div className="flex flex-col md:flex-row items-center justify-center gap-3">
                    {/* Physiotherapist Filter */}
                    <div className="bg-card p-1 rounded-xl shadow-sm border border-border flex overflow-x-auto">
                        <button
                            onClick={() => setSelectedPhysioId(null)}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${!selectedPhysioId
                                ? 'bg-purple-600 text-white shadow-md'
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                }`}
                        >
                            <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                                <Activity className="w-4 h-4" />
                            </div>
                            <span>{t('common.all')}</span>
                        </button>
                        {staffList.filter(s => s.role?.toLowerCase().includes('fisio')).map(physio => (
                            <button
                                key={physio.id}
                                onClick={() => setSelectedPhysioId(physio.id === selectedPhysioId ? null : physio.id)}
                                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${selectedPhysioId === physio.id
                                    ? 'bg-purple-600 text-white shadow-md'
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                    }`}
                            >
                                <div className="w-6 h-6 rounded-full overflow-hidden border-2 border-border shadow-sm bg-muted relative">
                                    {physio.photo_url ? (
                                        <Image src={physio.photo_url} alt={physio.first_name} fill className="object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-muted-foreground font-bold text-[10px]">
                                            {physio.first_name.charAt(0)}{physio.last_name.charAt(0)}
                                        </div>
                                    )}
                                </div>
                                <span>{physio.first_name}</span>
                            </button>
                        ))}
                    </div>

                    {/* Filter Tabs */}
                    <div className="bg-card p-1 rounded-xl shadow-sm border border-border flex overflow-x-auto">
                        {[
                            { id: 'day', label: t('treatments.filters.today') },
                            { id: 'week', label: t('treatments.filters.week') },
                            { id: 'month', label: t('treatments.filters.month') },
                            { id: 'all', label: t('treatments.filters.all') }
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setFilter(tab.id as any)}
                                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${filter === tab.id
                                    ? 'bg-primary text-white shadow-md'
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Report Button */}
                    <button
                        onClick={() => setIsReportOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg text-slate-600 dark:text-slate-300 font-bold text-sm hover:bg-slate-50 dark:hover:bg-zinc-800 transition-all shadow-sm"
                    >
                        <Activity className="w-4 h-4 text-primary/50" />
                        {t('treatments.reports_btn')}
                    </button>
                </div>
            </div>

            {/* Player Filter Bar */}
            <div className="flex flex-col gap-3">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest ml-2">{t('players.filter_by_player')}</p>
                <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar">
                    <button
                        onClick={() => setSelectedPlayerId(null)}
                        className={`flex flex-col items-center gap-2 min-w-[80px] p-2 rounded-2xl transition-all border-2 ${!selectedPlayerId ? 'bg-primary/5 border-primary shadow-sm' : 'bg-card border-transparent hover:bg-muted'}`}
                    >
                        <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                            <Activity className="w-6 h-6 rotate-45" />
                        </div>
                        <span className="text-[10px] font-bold uppercase truncate w-full text-center">{t('common.all')}</span>
                    </button>
                    {players.map(player => (
                        <button
                            key={player.id}
                            onClick={() => setSelectedPlayerId(player.id === selectedPlayerId ? null : player.id)}
                            className={`flex flex-col items-center gap-2 min-w-[80px] p-2 rounded-2xl transition-all border-2 ${selectedPlayerId === player.id ? 'bg-primary/5 border-primary shadow-sm' : 'bg-card border-transparent hover:bg-muted'}`}
                        >
                            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-border shadow-sm bg-muted relative">
                                {player.photo_url ? (
                                    <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-muted-foreground font-bold text-sm">
                                        {player.name.charAt(0)}
                                    </div>
                                )}
                            </div>
                            <span className="text-[10px] font-bold uppercase truncate w-full text-center leading-tight">
                                {player.name.split(' ')[0]}
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Chart 1: Volume */}
                <div className="card bg-card text-card-foreground p-6 shadow-sm rounded-xl border border-border flex flex-col h-80">
                    <h3 className="font-bold mb-6 flex items-center gap-2">
                        <Activity className="w-4 h-4 text-primary/50" />
                        {t('treatments.charts.volume')}
                    </h3>
                    <div className="flex-1 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={barData}>
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} interval={0} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }}
                                    itemStyle={{ color: '#0f172a' }}
                                    labelStyle={{ color: '#0f172a', fontWeight: 'bold', marginBottom: '4px' }}
                                    cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
                                />
                                <Bar dataKey="value" fill="#3B82F6" radius={[4, 4, 0, 0]} barSize={20} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Chart 2: Zones */}
                <div className="card bg-card text-card-foreground p-6 shadow-sm rounded-xl border border-border flex flex-col h-80">
                    <h3 className="font-bold mb-6 flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-purple-500" />
                        {t('treatments.charts.zones')}
                    </h3>
                    <div className="flex-1 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    innerRadius={50}
                                    outerRadius={70}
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
                                <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* New: Alerts Card */}
                <div className="card bg-card text-card-foreground p-6 shadow-sm rounded-xl border border-border flex flex-col h-80">
                    <h3 className="font-bold mb-4 flex items-center gap-2 text-red-500">
                        <Activity className="w-4 h-4" />
                        {t('common.alerts')}
                    </h3>
                    <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                        {alerts.length > 0 ? (
                            alerts.map((alert, idx) => (
                                <div key={idx} className={`p-3 rounded-lg border flex items-start gap-3 ${alert.type === 'warning' ? 'bg-red-50 border-red-100 text-red-700 dark:bg-red-900/20 dark:border-red-900/50 dark:text-red-300' : 'bg-blue-50 border-blue-100 text-blue-700 dark:bg-blue-900/20 dark:border-blue-900/50 dark:text-blue-300'}`}>
                                    <div className={`mt-0.5 p-1 rounded-full ${alert.type === 'warning' ? 'bg-red-200 dark:bg-red-800' : 'bg-blue-200 dark:bg-blue-800'}`}>
                                        <Activity className="w-3 h-3" />
                                    </div>
                                    <p className="text-xs font-semibold leading-relaxed">
                                        {alert.message}
                                    </p>
                                </div>
                            ))
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-50">
                                <Activity className="w-8 h-8 mb-2 stroke-1" />
                                <p className="text-xs">{t('common.no_alerts')}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Calendar Integration */}
            <TreatmentCalendar
                treatments={treatments}
                view={filter} // Pass filter directly
                onDateClick={(date) => handleAdd(date)}
                onEventClick={(t) => handleEdit(t)}
                onViewChange={(newView) => setFilter(newView)}
            />

            {/* Latest Treatments List */}
            <div className="card bg-card text-card-foreground shadow-sm rounded-xl border border-border relative overflow-hidden">
                <div className="p-6 border-b border-border">
                    <h2 className="text-xl font-bold text-foreground">{t('treatments.list.title')}</h2>
                    <p className="text-xs text-muted-foreground mt-1">{filteredData.length} {t('treatments.list.records_found')}</p>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-muted/30">
                            <tr>
                                <th className="py-4 px-6 text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('treatments.table.player')}</th>
                                <th className="py-4 px-6 text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('treatments.table.type_technique')}</th>
                                <th className="py-4 px-6 text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('treatments.table.zone')}</th>
                                <th className="py-4 px-6 text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('treatments.table.date')}</th>
                                <th className="py-4 px-6 text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('treatments.table.intensity')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {filteredData.length > 0 ? filteredData.map((treatment) => (
                                <tr
                                    key={treatment.id}
                                    className="hover:bg-gray-50 transition-colors group cursor-pointer"
                                    onClick={() => handleEdit(treatment)}
                                >
                                    <td className="py-4 px-6 text-foreground font-bold">{treatment.player?.name}</td>
                                    <td className="py-4 px-6">
                                        <div className="flex flex-col">
                                            <span className={`text-[10px] font-bold uppercase mb-1 w-fit px-1.5 py-0.5 rounded bg-red-500/10 text-red-500`}>
                                                {treatment.treatment_type === 'lesion' ? t('treatments.types.injury') : t('treatments.types.preventive')}
                                            </span>
                                            <span className="text-sm text-foreground font-medium">{treatment.technique}</span>
                                        </div>
                                    </td>
                                    <td className="py-4 px-6 text-sm text-muted-foreground">{treatment.body_zone}</td>
                                    <td className="py-4 px-6">
                                        <div className="text-sm font-medium text-foreground">
                                            {new Date(treatment.treatment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                                        </div>
                                        <div className="text-xs text-muted-foreground">{formatTime(treatment.treatment_time)}</div>
                                    </td>
                                    <td className="py-4 px-6">
                                        <IntensityBadge intensity={treatment.intensity} />
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-gray-400 italic">
                                        {t('treatments.list.empty')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Report Modal */}
            {isReportOpen && (
                <PhysioReport
                    treatments={treatments}
                    onClose={() => setIsReportOpen(false)}
                />
            )}

            {/* Modal for Edit/Add */}
            {isModalOpen && (
                // ... existing modal content ...
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-blue-900/40 backdrop-blur-md animate-fade-in" onClick={() => setIsModalOpen(false)}>
                    <div className="bg-white dark:bg-zinc-900 rounded-[3rem] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-blue-100 dark:border-zinc-800" onClick={e => e.stopPropagation()}>
                        {/* ... modal inner ... */}
                        <div className="p-8 bg-primary text-white flex justify-between items-center sticky top-0 z-10 rounded-t-[3rem]">
                            <div className="flex items-center gap-4">
                                <div className="p-2 bg-white/20 rounded-xl">
                                    <Activity className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-100/60 mb-0.5">{t('treatments.form.subtitle')}</p>
                                    <h2 className="text-xl font-black tracking-tight">{editingTreatment ? t('treatments.form.title_edit') : t('treatments.form.title_new')}</h2>
                                </div>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full transition-all">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-8">
                            <PermissionGate resource="treatments" action="update" fallback={
                                <TreatmentForm
                                    activeInjuries={activeInjuries}
                                    staffList={staffList}
                                    onSuccess={() => setIsModalOpen(false)}
                                    initialDate={initialDate}
                                    initialData={editingTreatment}
                                    readOnly={true}
                                />
                            }>
                                <TreatmentForm
                                    activeInjuries={activeInjuries}
                                    staffList={staffList}
                                    onSuccess={() => setIsModalOpen(false)}
                                    initialDate={initialDate}
                                    initialData={editingTreatment}
                                />
                            </PermissionGate>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
