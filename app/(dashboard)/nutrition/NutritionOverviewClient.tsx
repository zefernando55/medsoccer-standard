'use client'

import { useState, useMemo } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { Pill, Droplet, Utensils, TrendingUp, Calendar as CalendarIcon, Bell, CheckCircle2, Circle, Edit2, ChevronRight, User, Scale, X } from 'lucide-react'
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { format, subDays, startOfDay, isAfter, eachDayOfInterval } from 'date-fns'
import { es, enUS, fr, ru } from 'date-fns/locale'
const localeMap = { es, en: enUS, fr, ru }
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useTeamSelection } from '@/hooks/useTeamSelection'
import Link from 'next/link'

interface ChartDataPoint {
    name: string
    suplementos: number
    hidratacion: number
}

interface SupplementItem {
    id: string
    supplement_name: string
    timing: 'pre' | 'during' | 'post'
    dosage: string
    type: string
}

interface UpcomingItem {
    id: string
    player_id: string
    player_name: string
    player_photo: string | null
    player_number: number | null
    items: SupplementItem[]
    completed: boolean
    completed_item_ids: string[]
    time: string
}

interface Player {
    id: string
    name: string
    number: number | null
    photo_url: string | null
    position: string | null
}

interface Props {
    activePautas: number
    avgHydration: number
    activeMenus: number
    allSupplements: any[]
    allHydrationLogs: any[]
    upcomingSchedule: UpcomingItem[]
    players: Player[]
    todayLogs: any[]
}

export default function NutritionOverviewClient({
    activePautas,
    avgHydration,
    activeMenus,
    allSupplements,
    allHydrationLogs,
    upcomingSchedule,
    players,
    todayLogs
}: Props) {
    const { t, language } = useI18n()
    const currentLocale = localeMap[language as keyof typeof localeMap] || es
    const router = useRouter()
    const supabase = createClient()
    const { organizationId } = useOrganizationId()
    const { selectedTeamId } = useTeamSelection()
    const [period, setPeriod] = useState<'week' | 'month' | 'all'>('week')
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
    const [timingFilter, setTimingFilter] = useState<'all' | 'pre' | 'during' | 'post'>('all')

    const toggleCompletion = async (item: UpcomingItem) => {
        if (!organizationId) return
        const newStatus = !item.completed
        const today = new Date().toISOString().split('T')[0]

        // When completing whole guideline, we assume all items are taken
        const allItemIds = newStatus ? item.items.map(i => i.id) : []

        try {
            const { error } = await supabase
                .from('nutrition_intake_logs')
                .upsert({
                    player_id: item.player_id,
                    pauta_id: item.id,
                    date: today,
                    completed: newStatus,
                    completed_item_ids: allItemIds,
                    organization_id: organizationId,
                    team_id: selectedTeamId || null
                }, { onConflict: 'player_id, pauta_id, date' })

            if (error) throw error
            router.refresh()
        } catch (err: any) {
            console.error('Error updating status:', err)
        }
    }

    const toggleItemCompletion = async (item: UpcomingItem, supplementItemId: string) => {
        if (!organizationId) return
        const today = new Date().toISOString().split('T')[0]
        
        const currentCompletedIds = item.completed_item_ids || []
        const isCurrentlyCompleted = currentCompletedIds.includes(supplementItemId)
        
        let newCompletedIds: string[]
        if (isCurrentlyCompleted) {
            newCompletedIds = currentCompletedIds.filter(id => id !== supplementItemId)
        } else {
            newCompletedIds = [...currentCompletedIds, supplementItemId]
        }

        // Entire guideline is completed if ALL items are selected
        const isAllCompleted = newCompletedIds.length === item.items.length && item.items.length > 0

        try {
            const { error } = await supabase
                .from('nutrition_intake_logs')
                .upsert({
                    player_id: item.player_id,
                    pauta_id: item.id,
                    date: today,
                    completed: isAllCompleted,
                    completed_item_ids: newCompletedIds,
                    organization_id: organizationId,
                    team_id: selectedTeamId || null
                }, { onConflict: 'player_id, pauta_id, date' })

            if (error) throw error
            router.refresh()
        } catch (err: any) {
            console.error('Error updating item status:', err)
        }
    }

    const filteredUpcoming = useMemo(() => {
        let list = upcomingSchedule
        if (selectedPlayerId) {
            list = list.filter(item => item.player_id === selectedPlayerId)
        }
        
        if (timingFilter !== 'all') {
            list = list.filter(item => item.items.some(si => si.timing === timingFilter))
        }

        // Sort by timing importance: pre > during > post
        const timingOrder = { pre: 1, during: 2, post: 3 }
        
        return list.map(item => ({
            ...item,
            // Filter items within the item if needed or just sort them
            items: [...item.items].sort((a, b) => timingOrder[a.timing] - timingOrder[b.timing])
        }))
    }, [upcomingSchedule, selectedPlayerId, timingFilter])

    const chartData = useMemo(() => {
        const now = new Date()
        let startDate: Date

        if (period === 'week') startDate = subDays(now, 6)
        else if (period === 'month') startDate = subDays(now, 29)
        else {
            // "All" - finds the earliest date in logs or supplements
            const logDates = allHydrationLogs.map(l => new Date(l.date).getTime())
            const suppDates = allSupplements.map(s => new Date(s.start_date).getTime())
            const minDate = Math.min(...logDates, ...suppDates, now.getTime())
            startDate = new Date(minDate)
        }

        const days = eachDayOfInterval({ start: startOfDay(startDate), end: startOfDay(now) })

        return days.map(day => {
            const dateStr = format(day, 'yyyy-MM-dd')
            const dayOfWeek = day.getDay()

            // Count supplements for this day
            const suplementosCount = allSupplements
                .filter(s => {
                    if (selectedPlayerId && s.player_id !== selectedPlayerId) return false
                    const sStart = new Date(s.start_date)
                    const sEnd = s.end_date ? new Date(s.end_date) : null
                    const inDateRange = sStart <= day && (!sEnd || sEnd >= day)
                    const inDayOfWeek = !s.days_of_week || s.days_of_week.length === 0 || s.days_of_week.includes(dayOfWeek)
                    return inDateRange && inDayOfWeek
                }).length

            // Get hydration logs for this day
            const dayLogs = allHydrationLogs.filter(l => {
                const matchesPlayer = !selectedPlayerId || l.player_id === selectedPlayerId
                const logDate = l.date.includes('T') ? l.date.split('T')[0] : l.date
                return logDate === dateStr && matchesPlayer
            })

            let dayHydrationScore = 0
            if (dayLogs.length > 0) {
                const scores = dayLogs.map(log => {
                    let score = 0
                    let factors = 0
                    // 1. Weight loss (2% limit)
                    if (log.pre_weight && log.post_weight) {
                        const weightLoss = ((log.pre_weight - log.post_weight) / log.pre_weight) * 100
                        score += weightLoss < 2 ? 100 : Math.max(0, 100 - (weightLoss - 2) * 20)
                        factors++
                    }
                    // 2. Urine color (color 3 limit)
                    if (log.urine_color) {
                        score += log.urine_color <= 3 ? 100 : Math.max(0, 100 - (log.urine_color - 3) * 15)
                        factors++
                    }
                    // 3. SOSM / MX3 (65 limit)
                    if (log.sosm) {
                        // 65 or less is 100%, 150 or more is 0%
                        const sosmScore = log.sosm <= 65 ? 100 : Math.max(0, 100 - (log.sosm - 65) * 1.2)
                        score += sosmScore
                        factors++
                    }
                    return factors > 0 ? score / factors : 0
                })
                dayHydrationScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
            }

            return {
                name: period === 'all' ? format(day, 'dd/MM') : format(day, 'EEE', { locale: currentLocale }),
                fullDate: format(day, 'dd MMM', { locale: currentLocale }),
                suplementos: suplementosCount,
                hidratacion: dayHydrationScore
            }
        })
    }, [allSupplements, allHydrationLogs, period, selectedPlayerId])

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Player Filter */}
            <div className="bg-card p-4 rounded-[32px] border border-border shadow-soft overflow-hidden">
                <div className="flex items-center gap-4 overflow-x-auto pb-2 no-scrollbar scroll-smooth">
                    <button
                        onClick={() => setSelectedPlayerId(null)}
                        className={`flex flex-col items-center gap-2 min-w-[70px] transition-all ${!selectedPlayerId ? 'scale-110' : 'opacity-50 hover:opacity-100'}`}
                    >
                        <div className={`w-14 h-14 rounded-full border-2 flex items-center justify-center bg-muted/50 ${!selectedPlayerId ? 'border-primary ring-4 ring-primary/10' : 'border-transparent'}`}>
                            <User className={`w-6 h-6 ${!selectedPlayerId ? 'text-primary' : 'text-muted-foreground'}`} />
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${!selectedPlayerId ? 'text-primary' : 'text-muted-foreground'}`}>{t('nutrition.summary_pautas.all_players')}</span>
                    </button>

                    {players.map(player => {
                        const hasPending = upcomingSchedule.some(item => item.player_id === player.id && !item.completed)
                        const isSelected = selectedPlayerId === player.id

                        return (
                            <button
                                key={player.id}
                                onClick={() => setSelectedPlayerId(player.id)}
                                className={`flex flex-col items-center gap-2 min-w-[70px] transition-all relative ${isSelected ? 'scale-110' : 'opacity-50 hover:opacity-100'}`}
                            >
                                <div className={`w-14 h-14 rounded-full border-2 overflow-hidden bg-muted flex items-center justify-center ${isSelected ? 'border-primary ring-4 ring-primary/10' : 'border-transparent'}`}>
                                    {player.photo_url ? (
                                        <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-sm font-bold text-muted-foreground">{player.number || player.name.charAt(0)}</span>
                                    )}
                                </div>
                                <span className={`text-[10px] font-black uppercase tracking-tight truncate max-w-[65px] ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                                    {player.name.split(' ')[0]}
                                </span>
                                {hasPending && (
                                    <div className="absolute top-0 right-0 w-5 h-5 bg-rose-500 rounded-full border-2 border-card flex items-center justify-center animate-bounce shadow-lg">
                                        <Bell className="w-2.5 h-2.5 text-white" />
                                    </div>
                                )}
                            </button>
                        )
                    })}
                </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-primary/5 rounded-[32px] p-6 border border-primary/10 flex items-center gap-4 transition-all hover:shadow-md">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                        <Pill className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-primary/60">{t('nutrition.summary_stats.active_pautas')}</p>
                        <p className="text-2xl font-black text-primary">{activePautas}</p>
                    </div>
                </div>

                <div className="bg-blue-500/5 rounded-[32px] p-6 border border-blue-500/10 flex items-center gap-4 transition-all hover:shadow-md">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 shadow-inner">
                        <Droplet className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-blue-500/60">{t('nutrition.summary_stats.avg_hydration')}</p>
                        <p className="text-2xl font-black text-blue-500">{avgHydration}%</p>
                    </div>
                </div>

                <div className="bg-orange-500/5 rounded-[32px] p-6 border border-orange-500/10 flex items-center gap-4 transition-all hover:shadow-md">
                    <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500 shadow-inner">
                        <Utensils className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-orange-500/60">{t('nutrition.summary_stats.active_menus')}</p>
                        <p className="text-2xl font-black text-orange-500">{activeMenus}</p>
                    </div>
                </div>
            </div>

            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                {/* Charts Section */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-card p-6 rounded-[32px] border border-border shadow-soft h-[400px] flex flex-col">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="font-bold text-foreground flex items-center gap-2">
                                <TrendingUp className="w-4 h-4 text-primary" />
                                {t('nutrition.summary_charts.compliance_trend')}
                            </h3>
                            <div className="flex bg-muted/50 p-1 rounded-xl">
                                {(['week', 'month', 'all'] as const).map((periodKey) => (
                                    <button
                                        key={periodKey}
                                        onClick={() => setPeriod(periodKey)}
                                        className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${period === periodKey
                                            ? 'bg-primary text-primary-foreground shadow-sm'
                                            : 'text-muted-foreground hover:bg-muted'
                                            }`}
                                    >
                                        {t(`nutrition.charts.filter_${periodKey}`)}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex-1 min-h-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                    <XAxis
                                        dataKey="name"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                    />
                                    <YAxis
                                        yAxisId="left"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                                        label={{ value: t('nutrition.summary_charts.supplements_axis'), angle: -90, position: 'insideLeft', style: { fontSize: '10px', fontWeight: 'bold', fill: 'hsl(var(--primary))' } }}
                                    />
                                    <YAxis
                                        yAxisId="right"
                                        orientation="right"
                                        domain={[0, 100]}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#3B82F6', fontSize: 10 }}
                                        label={{ value: t('nutrition.summary_charts.hydration_axis'), angle: 90, position: 'insideRight', style: { fontSize: '10px', fontWeight: 'bold', fill: '#3B82F6' } }}
                                    />
                                    <Tooltip
                                        cursor={{ fill: 'hsl(var(--muted)/0.5)' }}
                                        contentStyle={{ borderRadius: '16px', border: '1px solid hsl(var(--border))', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', backgroundColor: 'hsl(var(--card))' }}
                                        labelFormatter={(val, props) => props[0]?.payload?.fullDate || val}
                                    />
                                    <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '15px' }} />
                                    <Bar yAxisId="left" dataKey="suplementos" name={t('nutrition.summary_charts.suplementos_legend')} fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} barSize={30} />
                                    <Line
                                        yAxisId="right"
                                        type="monotone"
                                        dataKey="hidratacion"
                                        name={t('nutrition.summary_charts.hidratacion_legend')}
                                        stroke="#3B82F6"
                                        strokeWidth={3}
                                        dot={{ r: 4, fill: '#3B82F6', strokeWidth: 2 }}
                                        activeDot={{ r: 6 }}
                                        connectNulls
                                    />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="bg-card p-6 rounded-[32px] border border-border shadow-soft overflow-hidden flex flex-col h-[400px]">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="font-bold text-foreground flex items-center gap-2 uppercase tracking-tight text-sm">
                                <CalendarIcon className="w-4 h-4 text-primary" />
                                {t('nutrition.summary_pautas.today_title')}
                            </h3>
                            <div className="flex bg-muted/60 p-1 rounded-xl">
                                {(['all', 'pre', 'during', 'post'] as const).map((tFilter) => (
                                    <button
                                        key={tFilter}
                                        onClick={() => setTimingFilter(tFilter)}
                                        className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${timingFilter === tFilter
                                            ? 'bg-primary text-primary-foreground shadow-sm'
                                            : 'text-muted-foreground hover:bg-muted'
                                            }`}
                                    >
                                        {tFilter === 'all' ? t('nutrition.summary_pautas.all_players') : tFilter.toUpperCase()}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-4 overflow-y-auto custom-scrollbar flex-1 pr-2">
                            {filteredUpcoming.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-muted-foreground text-sm py-12">
                                    <Pill className="w-12 h-12 mb-4 opacity-10" />
                                    <p className="font-medium">{t('nutrition.summary_pautas.no_pautas_player')}</p>
                                </div>
                            ) : (
                                filteredUpcoming.map((item, i) => (
                                    <div key={i} className={`flex items-start gap-4 p-4 rounded-3xl border transition-all ${item.completed ? 'bg-emerald-50/30 border-emerald-100 opacity-80' : 'bg-muted/30 border-border/50 hover:bg-muted/50'}`}>
                                        <div className="relative shrink-0">
                                            <div className={`w-12 h-12 rounded-full border-2 overflow-hidden ${item.completed ? 'border-emerald-500 shadow-emerald-100' : 'border-background shadow-sm'}`}>
                                                {item.player_photo ? (
                                                    <img src={item.player_photo} alt={item.player_name} className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">
                                                        {item.player_number || item.player_name.charAt(0)}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between mb-2">
                                                <p className="font-black text-sm text-foreground truncate">{item.player_name}</p>
                                                <Link
                                                    href="/nutrition/supplements"
                                                    className="p-1.5 hover:bg-primary/10 rounded-lg text-muted-foreground hover:text-primary transition-colors"
                                                >
                                                    <Edit2 className="w-3.5 h-3.5" />
                                                </Link>
                                            </div>

                                            <div className="space-y-4">
                                                {['pre', 'during', 'post'].map(zone => {
                                                    const zoneItems = item.items.filter(si => si.timing === zone)
                                                    if (zoneItems.length === 0) return null
                                                    if (timingFilter !== 'all' && timingFilter !== zone) return null
 
                                                    const colors = {
                                                        pre: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
                                                        during: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
                                                        post: 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                                                    }
 
                                                    return (
                                                        <div key={zone} className="flex flex-col gap-1.5 animate-in slide-in-from-left-2 duration-300">
                                                            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/50 ml-1">{t(('nutrition.timing.' + zone) as any)}</span>
                                                            <div className="flex flex-wrap gap-2">
                                                                {zoneItems.map(si => {
                                                                    const isTaken = item.completed_item_ids.includes(si.id)
                                                                    return (
                                                                        <button
                                                                            key={si.id}
                                                                            onClick={() => toggleItemCompletion(item, si.id)}
                                                                            className={`text-[10px] font-bold px-3 py-1.5 rounded-2xl border flex items-center gap-2 transition-all ${isTaken
                                                                                ? 'bg-primary text-primary-foreground border-primary shadow-sm scale-95'
                                                                                : colors[zone as keyof typeof colors] + ' hover:scale-105 active:scale-95'
                                                                                }`}
                                                                        >
                                                                            {isTaken ? (
                                                                                <CheckCircle2 className="w-3 h-3 text-white" />
                                                                            ) : (
                                                                                <Pill className="w-3 h-3 opacity-60" />
                                                                            )}
                                                                            <span className={isTaken ? 'line-through opacity-70' : ''}>
                                                                                {si.supplement_name}
                                                                                <span className={`ml-1 opacity-60 ${isTaken ? 'hidden' : ''}`}>({si.dosage})</span>
                                                                            </span>
                                                                        </button>
                                                                    )
                                                                })}
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        </div>

                                        {/* Selector de Completado */}
                                        <button
                                            onClick={() => toggleCompletion(item)}
                                            className={`shrink-0 flex flex-col items-center justify-center p-3 rounded-2xl border-2 transition-all min-w-[90px] ${item.completed
                                                ? 'bg-emerald-500 border-emerald-400 text-white shadow-lg shadow-emerald-200'
                                                : 'bg-rose-50 border-rose-100 text-rose-500 hover:bg-rose-100/50'
                                                }`}
                                        >
                                            {item.completed ? (
                                                <>
                                                    <CheckCircle2 className="w-5 h-5 mb-1" />
                                                    <span className="text-[9px] font-black uppercase tracking-widest">{t('nutrition.summary_pautas.status_completed')}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Bell className="w-5 h-5 mb-1 animate-pulse" />
                                                    <span className="text-[9px] font-black uppercase tracking-widest">{t('nutrition.summary_pautas.status_pending')}</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
