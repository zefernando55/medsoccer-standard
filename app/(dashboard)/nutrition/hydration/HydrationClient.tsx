'use client'

import { useState, useEffect } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { createClient } from '@/lib/supabase/client'
import { Droplet, Plus, Search, Trash2, Calendar, User, TrendingDown, TrendingUp, Info, Loader2, Upload } from 'lucide-react'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import HydrationCsvModal from './HydrationCsvModal'
import { format, subDays, startOfDay, isAfter } from 'date-fns'
import { es, enUS, fr, ru } from 'date-fns/locale'

const localeMap = {
    es: es,
    en: enUS,
    fr: fr,
    ru: ru
}
import {
    ResponsiveContainer,
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
    BarChart, Bar,
    PieChart, Pie, Cell
} from 'recharts'

interface HydrationLog {
    id: string
    player_id: string
    date: string
    pre_weight: number | null
    post_weight: number | null
    fluid_intake: number | null
    fluid_intake_l: number | null
    urine_output: number | null
    training_duration: number | null
    sweat_rate: number | null
    urine_color: number | null
    observations: string | null
    sosm: number | null
    sosm_baseline: number | null
    hydration_status: string | null
    player?: {
        name: string
    }
}

interface Player {
    id: string
    name: string
}

export default function HydrationClient({ initialLogs, players }: { initialLogs: HydrationLog[], players: Player[] }) {
    const { t, language } = useI18n()
    const currentLocale = localeMap[language as keyof typeof localeMap] || es
    const { organizationId } = useOrganizationId()
    const supabase = createClient()
    const [logs, setLogs] = useState<HydrationLog[]>(initialLogs)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [searchTerm, setSearchTerm] = useState('')
    const [loading, setLoading] = useState(false)
    const [isCsvModalOpen, setIsCsvModalOpen] = useState(false)
    const [mounted, setMounted] = useState(false)
    const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'all'>('week')

    useEffect(() => {
        setMounted(true)
    }, [])

    // Auto-refresh logs every 30 seconds
    useEffect(() => {
        if (!organizationId) return

        const refreshLogs = async () => {
            const { data } = await supabase
                .from('hydration_logs')
                .select('*, player:players(name)')
                .eq('organization_id', organizationId)
                .order('date', { ascending: false })

            if (data) {
                // Remove duplicates: keep only the latest entry per player per date
                const uniqueLogs = new Map<string, HydrationLog>()
                data.forEach(log => {
                    const key = `${log.player_id}_${log.date}`
                    if (!uniqueLogs.has(key)) {
                        uniqueLogs.set(key, log)
                    }
                })
                setLogs(Array.from(uniqueLogs.values()))
            }
        }

        // Initial refresh
        refreshLogs()

        // Set up interval
        const interval = setInterval(refreshLogs, 30000) // 30 seconds

        return () => clearInterval(interval)
    }, [organizationId, supabase])

    const [formData, setFormData] = useState({
        player_id: '',
        date: format(new Date(), 'yyyy-MM-dd'),
        pre_weight: '',
        post_weight: '',
        fluid_intake: '',
        fluid_intake_l: '',
        urine_output: '',
        training_duration: '',
        sweat_rate: '',
        urine_color: '1',
        observations: ''
    })

    // Auto-calculate sweat rate when relevant fields change
    useEffect(() => {
        const pre = parseFloat(formData.pre_weight)
        const post = parseFloat(formData.post_weight)
        const intake = parseFloat(formData.fluid_intake_l || '0')
        const urine = parseFloat(formData.urine_output || '0')
        const duration = parseFloat(formData.training_duration)

        if (pre && post && duration > 0) {
            const rate = ((pre - post) + (intake - urine)) / duration
            setFormData(prev => ({ ...prev, sweat_rate: rate.toFixed(2) }))
        }
    }, [formData.pre_weight, formData.post_weight, formData.fluid_intake_l, formData.urine_output, formData.training_duration])

    const filteredLogs = logs.filter(l =>
        l.player?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        l.date.includes(searchTerm)
    )

    const calculateDehydration = (log: HydrationLog) => {
        if (!log.pre_weight || !log.post_weight) return null
        const weightLoss = log.pre_weight - log.post_weight
        const percent = (weightLoss / log.pre_weight) * 100
        return percent.toFixed(1)
    }

    const getUrineColorInfo = (color: number) => {
        if (color <= 2) return { color: 'bg-yellow-100', text: t('nutrition.hydration_mod.status.hydrated'), textColor: 'text-green-600' }
        if (color <= 4) return { color: 'bg-yellow-200', text: t('nutrition.hydration_mod.status.mildly'), textColor: 'text-yellow-600' }
        if (color <= 6) return { color: 'bg-yellow-400', text: t('nutrition.hydration_mod.status.moderately'), textColor: 'text-orange-600' }
        return { color: 'bg-yellow-600', text: t('nutrition.hydration_mod.status.severely'), textColor: 'text-red-600' }
    }

    const getSosmStatus = (sosm: number | null) => {
        if (sosm === null) return null
        if (sosm < 65) return { label: t('nutrition.hydration_mod.status.hydrated'), color: '#10b981', tailwind: 'text-green-600', key: 'hydrated' }
        if (sosm <= 100) return { label: t('nutrition.hydration_mod.status.mildly_full'), color: '#fbbf24', tailwind: 'text-yellow-600', key: 'mildly' }
        if (sosm <= 150) return { label: t('nutrition.hydration_mod.status.moderately_full'), color: '#f97316', tailwind: 'text-orange-600', key: 'moderately' }
        return { label: t('nutrition.hydration_mod.status.severely_full'), color: '#ef4444', tailwind: 'text-red-600', key: 'severely' }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!organizationId) return

        setLoading(true)
        try {
            const entry = {
                ...formData,
                pre_weight: formData.pre_weight ? parseFloat(formData.pre_weight) : null,
                post_weight: formData.post_weight ? parseFloat(formData.post_weight) : null,
                fluid_intake: formData.fluid_intake ? parseInt(formData.fluid_intake) : null,
                fluid_intake_l: formData.fluid_intake_l ? parseFloat(formData.fluid_intake_l) : null,
                urine_output: formData.urine_output ? parseFloat(formData.urine_output) : null,
                training_duration: formData.training_duration ? parseFloat(formData.training_duration) : null,
                sweat_rate: formData.sweat_rate ? parseFloat(formData.sweat_rate) : null,
                urine_color: parseInt(formData.urine_color),
                organization_id: organizationId
            }
            console.log('Inserting hydration log with:', entry)

            const { data, error } = await supabase
                .from('hydration_logs')
                .insert([entry])
                .select('*, player:players(name)')
                .single()

            if (error) {
                console.error('Supabase error saving hydration log:', error)
                throw error
            }

            setLogs([data, ...logs])
            setIsModalOpen(false)
            setFormData({
                player_id: '',
                date: format(new Date(), 'yyyy-MM-dd'),
                pre_weight: '',
                post_weight: '',
                fluid_intake: '',
                fluid_intake_l: '',
                urine_output: '',
                training_duration: '',
                sweat_rate: '',
                urine_color: '1',
                observations: ''
            })
        } catch (err: any) {
            console.error('Error saving hydration log:', err)
            alert(`Error al guardar el registro: ${err?.message || 'Error desconocido'}`)
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm(t('common.confirm_delete'))) return

        try {
            const { error } = await supabase.from('hydration_logs').delete().eq('id', id)
            if (error) throw error
            setLogs(logs.filter(l => l.id !== id))
        } catch (err) {
            console.error('Error deleting log:', err)
            alert('Error al eliminar')
        }
    }


    // --- CHART DATA PROCESSING ---
    const getFilteredChartData = () => {
        const now = new Date()
        const startDate = period === 'day' ? subDays(now, 1) :
            period === 'week' ? subDays(now, 7) :
                period === 'month' ? subDays(now, 30) :
                    new Date(0)

        // Remove duplicates before filtering
        const uniqueLogsMap = new Map<string, HydrationLog>()
        logs.forEach(log => {
            const key = `${log.player_id}_${log.date}`
            const existing = uniqueLogsMap.get(key)
            // Keep the one with more data (more non-null fields)
            if (!existing || (log.sosm !== null && existing.sosm === null)) {
                uniqueLogsMap.set(key, log)
            }
        })
        const uniqueLogs = Array.from(uniqueLogsMap.values())

        // ONLY use logs with MX3 data (sosm or hydration_status)
        const chartLogs = uniqueLogs
            .filter(l => {
                const hasDate = period === 'all' || isAfter(new Date(l.date), startOfDay(startDate))
                const hasMX3Data = l.sosm !== null || l.hydration_status !== null
                return hasDate && hasMX3Data
            })
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

        // Group by day for team average line chart (SOSM values)
        const lineGroups: Record<string, { sum: number, count: number }> = {}
        chartLogs.forEach(l => {
            if (l.sosm !== null) {
                const d = format(new Date(l.date), 'yyyy-MM-dd')
                if (!lineGroups[d]) lineGroups[d] = { sum: 0, count: 0 }
                lineGroups[d].sum += l.sosm
                lineGroups[d].count++
            }
        })

        const lineData = Object.entries(lineGroups)
            .map(([dateRaw, stats]) => ({
                dateRaw,
                date: format(new Date(dateRaw), 'dd/MM'),
                fullDate: format(new Date(dateRaw), 'dd MMM', { locale: currentLocale }),
                sosm: Math.round(stats.sum / stats.count)
            }))
            .sort((a, b) => a.dateRaw.localeCompare(b.dateRaw))

        // Bar chart: Daily distribution by SOSM status
        const barGroups: Record<string, any> = {}
        chartLogs.forEach(l => {
            const status = getSosmStatus(l.sosm)
            if (status) {
                const d = format(new Date(l.date), 'yyyy-MM-dd')
                if (!barGroups[d]) {
                    barGroups[d] = { date: d, hydrated: 0, mildly: 0, moderately: 0, severely: 0 }
                }
                barGroups[d][status.key]++
            }
        })
        const barData = Object.values(barGroups).sort((a: any, b: any) => a.date.localeCompare(b.date))

        // Donut chart: Overall distribution by SOSM status
        const statusCounts = { hydrated: 0, mildly: 0, moderately: 0, severely: 0 }
        chartLogs.forEach(l => {
            const status = getSosmStatus(l.sosm)
            if (status) {
                statusCounts[status.key as keyof typeof statusCounts]++
            }
        })
        const donutData = [
            { name: t('nutrition.hydration_mod.status.hydrated'), value: statusCounts.hydrated, color: '#10b981' },
            { name: t('nutrition.hydration_mod.status.mildly_full'), value: statusCounts.mildly, color: '#fbbf24' },
            { name: t('nutrition.hydration_mod.status.moderately_full'), value: statusCounts.moderately, color: '#f97316' },
            { name: t('nutrition.hydration_mod.status.severely_full'), value: statusCounts.severely, color: '#ef4444' }
        ].filter(d => d.value > 0)

        return { lineData, barData, donutData }
    }

    const { lineData, barData, donutData } = getFilteredChartData()

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between gap-4">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                        type="text"
                        placeholder={t('nutrition.hydration_mod.search_placeholder')}
                        className="w-full pl-10 pr-4 py-2 bg-muted/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setIsCsvModalOpen(true)}
                        className="flex items-center gap-2 bg-emerald-500/10 text-emerald-600 px-4 py-2 rounded-xl font-bold hover:bg-emerald-500/20 transition-all border border-emerald-500/20"
                    >
                        <Upload className="w-4 h-4" />
                        {t('nutrition.hydration_mod.import_csv')}
                    </button>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl font-bold hover:bg-primary/90 transition-colors shadow-sm"
                    >
                        <Plus className="w-4 h-4" />
                        {t('nutrition.new_hydration')}
                    </button>
                </div>
            </div>

            {/* Charts Section */}
            <div className="flex flex-col gap-4 pb-4">
                <div className="flex items-center justify-between bg-card/50 p-2 rounded-2xl border border-border/50">
                    <div className="flex bg-muted/50 p-1 rounded-xl">
                        {(['day', 'week', 'month', 'all'] as const).map((p) => (
                            <button
                                key={p}
                                onClick={() => setPeriod(p)}
                                className={`px-6 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${period === p
                                    ? 'bg-primary text-primary-foreground shadow-sm'
                                    : 'text-muted-foreground hover:bg-muted'
                                    }`}
                            >
                                {t(`nutrition.charts.filter_${p}`)}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Line Chart: History - With Internal Scroll */}
                    <div className="lg:col-span-12 bg-card rounded-[32px] border border-border p-6 shadow-sm overflow-hidden flex flex-col">
                        <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-6 pl-2">
                            {t('nutrition.hydration_mod.history_title')}
                        </h3>
                        <div className="overflow-x-auto pb-2 no-scrollbar">
                            <div style={{ minWidth: lineData.length > 10 ? `${lineData.length * 50}px` : '100%' }}>
                                <div className="h-[250px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={lineData}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                                            <XAxis
                                                dataKey="date"
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 10, fontWeight: 700 }}
                                                dy={10}
                                            />
                                            <YAxis
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 10, fontWeight: 700 }}
                                            />
                                            <Tooltip
                                                contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                                                labelStyle={{ fontWeight: 800, marginBottom: '4px' }}
                                            />
                                            <Line
                                                type="monotoneX"
                                                dataKey="sosm"
                                                stroke="#3b82f6"
                                                strokeWidth={3}
                                                dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                                                activeDot={{ r: 6, strokeWidth: 0 }}
                                                name={t('nutrition.hydration_mod.score_label')}
                                                animationDuration={800}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bar Chart: Daily Status - Fixed */}
                    <div className="lg:col-span-8 bg-card rounded-[32px] border border-border p-6 shadow-sm">
                        <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-6 pl-2">
                            {t('nutrition.hydration_mod.daily_status_title')}
                        </h3>
                        <div className="h-[250px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={barData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                                    <XAxis
                                        dataKey="date"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 10, fontWeight: 700 }}
                                        tickFormatter={(val) => format(new Date(val), 'dd/MM')}
                                        dy={10}
                                    />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                                    />
                                    <Bar dataKey="hydrated" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} name={t('nutrition.hydration_mod.status.hydrated')} />
                                    <Bar dataKey="mildly" stackId="a" fill="#fbbf24" name={t('nutrition.hydration_mod.status.mildly_full')} />
                                    <Bar dataKey="moderately" stackId="a" fill="#f97316" name={t('nutrition.hydration_mod.status.moderately_full')} />
                                    <Bar dataKey="severely" stackId="a" fill="#ef4444" radius={[6, 6, 0, 0]} name={t('nutrition.hydration_mod.status.severely_full')} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Donut Chart: Summary - Fixed */}
                    <div className="lg:col-span-4 bg-card rounded-[32px] border border-border p-6 shadow-sm">
                        <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-6 pl-2">
                            {t('nutrition.hydration_mod.status_summary_title')}
                        </h3>
                        <div className="h-[180px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={donutData}
                                        innerRadius={50}
                                        outerRadius={70}
                                        paddingAngle={5}
                                        dataKey="value"
                                    >
                                        {donutData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="space-y-2 mt-4 px-2">
                            {donutData.map((d, i) => (
                                <div key={i} className="flex items-center justify-between group">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 rounded-full shadow-sm" style={{ backgroundColor: d.color }} />
                                        <span className="text-[10px] font-bold text-muted-foreground group-hover:text-foreground transition-colors">{d.name}</span>
                                    </div>
                                    <span className="text-[10px] font-black">{d.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
                <div className="max-h-[400px] overflow-y-auto no-scrollbar">
                    <table className="w-full text-left text-sm border-separate border-spacing-0">
                        <thead className="sticky top-0 z-10">
                            <tr className="bg-muted/90 backdrop-blur text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                <th className="px-6 py-4 border-b border-border">{t('common.date')}</th>
                                <th className="px-6 py-4 border-b border-border">{t('common.player')}</th>
                                <th className="px-6 py-4 text-center border-b border-border">{t('nutrition.pre_weight')}</th>
                                <th className="px-6 py-4 text-center border-b border-border">{t('nutrition.post_weight')}</th>
                                <th className="px-6 py-4 text-center border-b border-border">{t('nutrition.fluid_intake_l')}</th>
                                <th className="px-6 py-4 text-center border-b border-border">{t('nutrition.urine_output')}</th>
                                <th className="px-6 py-4 text-center border-b border-border">{t('nutrition.training_duration')}</th>
                                <th className="px-6 py-4 text-center bg-primary/5 border-b border-primary/20">{t('nutrition.sweat_rate')}</th>
                                <th className="px-6 py-4 text-center border-b border-border">{t('nutrition.urine_color')}</th>
                                <th className="px-6 py-4 text-center border-b border-border">{t('nutrition.hydration_mod.score_label')}</th>
                                <th className="px-6 py-4 text-right border-b border-border">{t('common.actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {filteredLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={11} className="px-6 py-20 text-center text-muted-foreground italic">
                                        {t('nutrition.hydration_mod.no_records')}
                                    </td>
                                </tr>
                            ) : (
                                filteredLogs.map((log) => {
                                    const dehydration = calculateDehydration(log)
                                    const isHigh = dehydration && parseFloat(dehydration) > 2
                                    const urineInfo = getUrineColorInfo(log.urine_color || 1)

                                    return (
                                        <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                                            <td className="px-6 py-4 font-bold text-foreground">
                                                {mounted ? format(new Date(log.date), 'dd/MM/yyyy') : ''}
                                            </td>
                                            <td className="px-6 py-4 font-bold text-primary">
                                                {log.player?.name}
                                            </td>
                                            <td className="px-6 py-4 text-center font-medium">
                                                {log.pre_weight || '-'}
                                            </td>
                                            <td className="px-6 py-4 text-center font-medium">
                                                {log.post_weight || '-'}
                                            </td>
                                            <td className="px-6 py-4 text-center font-medium text-blue-600">
                                                {log.fluid_intake_l || '-'}
                                            </td>
                                            <td className="px-6 py-4 text-center font-medium text-orange-600">
                                                {log.urine_output || '-'}
                                            </td>
                                            <td className="px-6 py-4 text-center font-medium">
                                                {log.training_duration || '-'}
                                            </td>
                                            <td className="px-6 py-4 text-center bg-primary/5">
                                                <span className="font-black text-primary">{log.sweat_rate || '-'}</span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex flex-col items-center">
                                                    {dehydration ? (
                                                        <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black ${isHigh ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                                                            {dehydration}%
                                                        </div>
                                                    ) : '-'}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex flex-col items-center gap-1">
                                                    <div className={`w-8 h-4 rounded-full ${urineInfo.color} border border-black/10`} />
                                                    <span className={`text-[9px] font-black uppercase ${urineInfo.textColor}`}>{urineInfo.text}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                {log.sosm ? (
                                                    <div className="flex flex-col items-center">
                                                        <span className="text-sm font-black text-foreground">{log.sosm}</span>
                                                        {log.sosm_baseline && (
                                                            <span className="text-[8px] text-muted-foreground">{t('nutrition.hydration_mod.base_label')}: {log.sosm_baseline}</span>
                                                        )}
                                                        {(() => {
                                                            const status = getSosmStatus(log.sosm)
                                                            return status ? (
                                                                <span className={`text-[8px] font-black uppercase mt-1 ${status.tailwind}`}>
                                                                    {status.label}
                                                                </span>
                                                            ) : null
                                                        })()}
                                                    </div>
                                                ) : '-'}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={() => handleDelete(log.id)}
                                                    className="p-2 text-muted-foreground hover:text-destructive transition-colors"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-card w-full max-w-lg rounded-[32px] shadow-2xl overflow-hidden border border-border animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
                        <div className="p-8 border-b border-border bg-blue-500/5 flex-shrink-0">
                            <h2 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-3">
                                <Droplet className="w-6 h-6 text-blue-500" />
                                {t('nutrition.new_hydration')}
                            </h2>
                        </div>
                        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                            <div className="p-8 space-y-6 overflow-y-auto no-scrollbar flex-1">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-1.5 md:col-span-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.hydration_mod.form.player')}</label>
                                        <select
                                            required
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium text-foreground"
                                            value={formData.player_id}
                                            onChange={e => setFormData({ ...formData, player_id: e.target.value })}
                                        >
                                            <option value="" className="text-muted-foreground">{t('nutrition.supplements.form.placeholder_search')}</option>
                                            {players.map(p => (
                                                <option key={p.id} value={p.id}>{p.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-1.5 md:col-span-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.hydration_mod.form.date')}</label>
                                        <input
                                            type="date"
                                            required
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                            value={formData.date}
                                            onChange={e => setFormData({ ...formData, date: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.pre_weight')} (kg)</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            placeholder="0.00"
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                            value={formData.pre_weight}
                                            onChange={e => setFormData({ ...formData, pre_weight: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.post_weight')} (kg)</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            placeholder="0.00"
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                            value={formData.post_weight}
                                            onChange={e => setFormData({ ...formData, post_weight: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.fluid_intake_l')}</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            placeholder="0.00"
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium text-blue-600"
                                            value={formData.fluid_intake_l}
                                            onChange={e => setFormData({ ...formData, fluid_intake_l: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.urine_output')}</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            placeholder="0.00"
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium text-orange-600"
                                            value={formData.urine_output}
                                            onChange={e => setFormData({ ...formData, urine_output: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.training_duration')}</label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            placeholder="0.0"
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                            value={formData.training_duration}
                                            onChange={e => setFormData({ ...formData, training_duration: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">{t('nutrition.sweat_rate')}</label>
                                        <input
                                            type="text"
                                            readOnly
                                            className="w-full bg-primary/5 border border-primary/20 rounded-xl px-4 py-2.5 font-black text-primary transition-all cursor-not-allowed"
                                            value={formData.sweat_rate}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                                            {t('nutrition.hydration_mod.form.urine_color_scale')}
                                        </label>
                                        <input
                                            type="range"
                                            min="1"
                                            max="8"
                                            className="w-full accent-yellow-500"
                                            value={formData.urine_color}
                                            onChange={e => setFormData({ ...formData, urine_color: e.target.value })}
                                        />
                                        <div className="flex justify-between px-1">
                                            <span className="text-[8px] font-bold text-green-600 uppercase">{t('nutrition.hydration_mod.form.optimal')}</span>
                                            <span className="text-[8px] font-bold text-red-600 uppercase">{t('nutrition.hydration_mod.form.critical')}</span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 text-center flex flex-col items-center justify-center bg-yellow-50 dark:bg-yellow-950/20 rounded-2xl p-2">
                                        <div className={`w-full h-4 rounded-full border border-black/5 ${getUrineColorInfo(parseInt(formData.urine_color)).color}`} />
                                        <span className="text-[10px] font-bold mt-1 dark:text-yellow-200/80">{t('nutrition.hydration_mod.form.selected_scale')}: {formData.urine_color}</span>
                                    </div>

                                    <div className="space-y-1.5 md:col-span-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.hydration_mod.form.observations')}</label>
                                        <textarea
                                            rows={2}
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium resize-none"
                                            value={formData.observations}
                                            onChange={e => setFormData({ ...formData, observations: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="p-8 border-t border-border bg-muted/10 flex gap-4 flex-shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 bg-muted text-muted-foreground px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-muted/80 transition-all"
                                >
                                    {t('common.cancel')}
                                </button>
                                <button
                                    disabled={loading}
                                    type="submit"
                                    className="flex-1 bg-primary text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all shadow-lg shadow-primary/25 disabled:opacity-50"
                                >
                                    {loading ? t('common.saving') : t('common.save')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {isCsvModalOpen && (
                <HydrationCsvModal
                    players={players}
                    organizationId={organizationId || ''}
                    supabase={supabase}
                    onClose={() => setIsCsvModalOpen(false)}
                    onSuccess={() => {
                        // Refresh data (could be optimized)
                        window.location.reload()
                    }}
                />
            )}
        </div>
    )
}
