'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { format, subDays, isAfter, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowLeft, Calendar, Activity, TrendingUp, AlertCircle, Heart } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import {
    calculateDailyLoad,
    calculateACWR,
    calculateEWMA,
    calculateWellnessScore,
    calculateMonotonyAndStrain,
    getLoadStatus,
    type DailyLoad,
    type WellnessLog
} from '@/lib/utils/load-calculations'
import LoadEvolutionChart from './LoadEvolutionChart'
import ACWRChart from './ACWRChart'
import WellnessTrendChart from './WellnessTrendChart'
import LoadAlerts from './LoadAlerts'

// Date-fns locales
import { ru, fr, enGB } from 'date-fns/locale'
const locales: Record<string, any> = { es, ru, fr, en: enGB }

interface InternalLoadDashboardClientProps {
    player: any
    rpeLogs: any[]
    wellnessLogs: any[]
    sessionLogs?: any[]
}

export default function InternalLoadDashboardClient({
    player,
    rpeLogs,
    wellnessLogs,
    sessionLogs = []
}: InternalLoadDashboardClientProps) {
    const { t, language } = useI18n()
    const router = useRouter()
    const currentLocale = locales[language] || es
    const [dateRange, setDateRange] = useState(28) // Default lookback window

    // Process Data
    const { processedData, currentMetrics, alerts } = useMemo(() => {
        // 1. Map RPE logs to Daily Load
        // 1. Map RPE logs (Team Sessions) to Daily Load
        const teamLoads: DailyLoad[] = rpeLogs.map(log => {
            // Fix: Prioritize duration from linked event, fallback to default if missing
            const duration = log.calendar_events?.duration
                || log.session_duration
                || (log.session_type === 'match' ? 90 : 60);

            return {
                date: log.date || (log.created_at ? log.created_at.split('T')[0] : ''),
                load: calculateDailyLoad(log.rpe_value, duration)
            }
        }).filter(l => l.date)

        // 1.5 Map Readaptation Sessions (sessionLogs) to Daily Load
        const sessionLoads: DailyLoad[] = (sessionLogs || []).map(sess => ({
            date: sess.session_date ? sess.session_date.split('T')[0] : '',
            load: calculateDailyLoad(sess.rpe, sess.duration_minutes)
        })).filter(l => l.date)

        // Combine both sources
        const dailyLoads: DailyLoad[] = [...teamLoads, ...sessionLoads]

        // 2. Map Wellness Logs
        const wellnessMap = new Map()
        wellnessLogs.forEach(log => {
            const date = log.log_date || (log.created_at ? log.created_at.split('T')[0] : '')
            if (date) {
                wellnessMap.set(date, calculateWellnessScore(log))
            }
        })

        // 3. Generate Time Series for Charts
        // We go back dateRange + 28 days for accurate Chronic calculation even at start of chart
        const totalLookback = dateRange + 28
        const today = new Date()
        const chartData = []

        for (let i = totalLookback; i >= 0; i--) {
            const d = subDays(today, i)
            const dateStr = format(d, 'yyyy-MM-dd')

            // Calc Metrics for this day
            // Only consider loads UP TO this day for calc
            const relevantLoads = dailyLoads.filter(l => !isAfter(parseISO(l.date), d))

            const acwr = calculateACWR(relevantLoads, dateStr)
            const ewma = calculateEWMA(relevantLoads, dateStr)
            const wellness = wellnessMap.get(dateStr)

            // Fix: SUM loads if there are multiple sessions in a day
            const dayLoad = dailyLoads
                .filter(l => l.date === dateStr)
                .reduce((acc, curr) => acc + curr.load, 0)

            // Add to dataset if within visible range
            if (i <= dateRange) {
                chartData.push({
                    date: dateStr,
                    dateFormatted: format(d, 'dd MMM', { locale: currentLocale }),
                    dailyLoad: dayLoad,
                    acuteLoad: ewma.acute, // Using EWMA for visualized lines as preferred
                    chronicLoad: ewma.chronic,
                    acwr: ewma.ratio,
                    wellnessScore: wellness?.score || null,
                    wellnessDetails: wellness
                })
            }
        }

        // 4. Current Status (Latest Day)
        const latestData = chartData[chartData.length - 1] || {}
        const monotonyStrain = calculateMonotonyAndStrain(dailyLoads, format(today, 'yyyy-MM-dd'))

        // Alerts Logic
        const currentAlerts = []
        const acwrStatus = getLoadStatus(latestData.acwr || 0, latestData.wellnessScore || 50)

        if (acwrStatus.status !== 'success') {
            currentAlerts.push({ status: acwrStatus.status, text: `ACWR: ${t(`load.${acwrStatus.labelKey}` as any)} (${latestData.acwr})` })
        }
        if (monotonyStrain.monotony > 2) {
            currentAlerts.push({ status: 'warning', text: `${t('load.high_monotony')} (${monotonyStrain.monotony})` })
        }
        if (latestData.wellnessScore && latestData.wellnessScore < 40) {
            currentAlerts.push({ status: 'destructive', text: t('load.low_wellness_fatigue') })
        }
        // Check for Load Spikes (>150% chronic)
        if (latestData.dailyLoad > (latestData.chronicLoad * 1.5)) {
            currentAlerts.push({ status: 'warning', text: t('load.load_spike_detected') })
        }

        return {
            processedData: chartData,
            currentMetrics: {
                ...latestData,
                monotony: monotonyStrain.monotony,
                strain: monotonyStrain.strain
            },
            alerts: currentAlerts
        }
    }, [rpeLogs, wellnessLogs, dateRange, t, currentLocale])

    return (
        <div className="min-h-screen bg-slate-50/50 dark:bg-black/20 pb-20">
            {/* Header */}
            <header className="bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 sticky top-0 z-30">
                <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => router.back()}
                            className="p-2 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-full transition-colors"
                        >
                            <ArrowLeft className="w-5 h-5 text-slate-500" />
                        </button>
                        <div className="flex items-center gap-3">
                            {player.photo_url ? (
                                <img src={player.photo_url} alt={player.name} className="w-10 h-10 rounded-full object-cover border border-slate-200" />
                            ) : (
                                <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 font-bold text-xs">
                                    {player.name.substring(0, 2).toUpperCase()}
                                </div>
                            )}
                            <div>
                                <h1 className="text-sm font-black uppercase tracking-wide text-slate-900 dark:text-white">{player.name}</h1>
                                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">{t('load.title_internal')}</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className={`px-3 py-1 rounded-full border text-xs font-black uppercase tracking-wider flex items-center gap-2 ${currentMetrics.acwr > 1.5 ? 'bg-red-50 text-red-600 border-red-200' :
                            currentMetrics.acwr < 0.8 ? 'bg-yellow-50 text-yellow-600 border-yellow-200' :
                                'bg-emerald-50 text-emerald-600 border-emerald-200'
                            }`}>
                            <div className={`w-2 h-2 rounded-full ${currentMetrics.acwr > 1.5 ? 'bg-red-500' :
                                currentMetrics.acwr < 0.8 ? 'bg-yellow-500' :
                                    'bg-emerald-500'
                                }`} />
                            {t('load.status')}: {currentMetrics.acwr > 1.5 ? t('load.status_risk') : currentMetrics.acwr < 0.8 ? t('load.status_low') : t('load.status_optimal')}
                        </div>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 md:px-6 py-8 space-y-8">

                {/* 1. KPIs Row */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white dark:bg-zinc-900 p-5 rounded-[2rem] shadow-sm border border-slate-200 dark:border-zinc-800">
                        <div className="flex items-center gap-2 mb-2 text-slate-400">
                            <Activity className="w-4 h-4" />
                            <span className="text-[10px] font-black uppercase tracking-widest">ACWR (EWMA)</span>
                        </div>
                        <div className="flex items-end gap-2">
                            <span className="text-3xl font-black text-slate-900 dark:text-white">{currentMetrics.acwr || '-'}</span>
                            <span className="text-xs font-bold text-slate-400 mb-1">{t('load.unit_ratio')}</span>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-zinc-900 p-5 rounded-[2rem] shadow-sm border border-slate-200 dark:border-zinc-800">
                        <div className="flex items-center gap-2 mb-2 text-slate-400">
                            <TrendingUp className="w-4 h-4" />
                            <span className="text-[10px] font-black uppercase tracking-widest">{t('load.strain_weekly')}</span>
                        </div>
                        <div className="flex items-end gap-2">
                            <span className="text-3xl font-black text-slate-900 dark:text-white">{currentMetrics.strain || '-'}</span>
                            <span className="text-xs font-bold text-slate-400 mb-1">{t('load.unit_ua')}</span>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-zinc-900 p-5 rounded-[2rem] shadow-sm border border-slate-200 dark:border-zinc-800">
                        <div className="flex items-center gap-2 mb-2 text-slate-400">
                            <Heart className="w-4 h-4" />
                            <span className="text-[10px] font-black uppercase tracking-widest">{t('load.wellness_today')}</span>
                        </div>
                        <div className="flex items-end gap-2">
                            <span className={`text-3xl font-black ${(currentMetrics.wellnessScore || 0) < 50 ? 'text-red-500' : 'text-emerald-500'}`}>
                                {currentMetrics.wellnessScore || '-'}
                            </span>
                            <span className="text-xs font-bold text-slate-400 mb-1">/100</span>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-zinc-900 p-5 rounded-[2rem] shadow-sm border border-slate-200 dark:border-zinc-800">
                        <div className="flex items-center gap-2 mb-2 text-slate-400">
                            <AlertCircle className="w-4 h-4" />
                            <span className="text-[10px] font-black uppercase tracking-widest">{t('load.monotony')}</span>
                        </div>
                        <div className="flex items-end gap-2">
                            <span className="text-3xl font-black text-slate-900 dark:text-white">{currentMetrics.monotony || '-'}</span>
                            <span className="text-xs font-bold text-slate-400 mb-1">{t('load.unit_idx')}</span>
                        </div>
                    </div>
                </div>

                {/* 2. Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                    {/* Left Column: Alerts & Analysis */}
                    <div className="space-y-6">
                        {/* Alerts Box */}
                        <div className="bg-white dark:bg-zinc-900 p-6 rounded-[2.5rem] shadow-xl border border-slate-200 dark:border-zinc-800 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-24 bg-red-500/5 rounded-full blur-3xl -mr-12 -mt-12 pointer-events-none"></div>
                            <h2 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white mb-4 relative z-10">{t('load.state_alerts')}</h2>

                            {alerts.length > 0 ? (
                                <LoadAlerts alerts={alerts} />
                            ) : (
                                <div className="p-6 bg-emerald-50 dark:bg-emerald-900/10 rounded-2xl border border-emerald-100 dark:border-emerald-900/20 text-center">
                                    <Heart className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">{t('load.all_in_order')}</p>
                                    <p className="text-xs text-emerald-600/80">{t('load.player_in_optimal_zone')}</p>
                                </div>
                            )}
                        </div>

                        {/* Recent Status Summary */}
                        <div className="bg-slate-50 dark:bg-zinc-800/50 p-6 rounded-[2.5rem] border border-slate-200 dark:border-zinc-800">
                            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4">{t('load.summary_7d')}</h3>
                            <div className="space-y-4">
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-slate-600 font-medium">{t('load.avg_acute_load')}</span>
                                    <span className="font-bold">{Math.round(currentMetrics.acuteLoad || 0)} {t('load.unit_ua').toUpperCase()}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-slate-600 font-medium">{t('load.avg_wellness')}</span>
                                    <span className="font-bold">
                                        {Math.round(processedData.slice(-7).reduce((acc, curr) => acc + (curr.wellnessScore || 0), 0) / 7)} / 100
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Charts */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* Chart 1: Load Evolution */}
                        <div className="bg-white dark:bg-zinc-900 p-6 rounded-[2.5rem] shadow-sm border border-slate-200 dark:border-zinc-800">
                            <div className="flex items-center justify-between mb-6">
                                <div>
                                    <h3 className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-white">{t('load.team_load_evolution')}</h3>
                                    <p className="text-xs text-slate-400 font-medium">{t('load.daily_vs_acute_chronic')}</p>
                                </div>
                                <select
                                    value={dateRange}
                                    onChange={(e) => setDateRange(Number(e.target.value))}
                                    className="bg-slate-100 text-slate-600 text-xs font-bold py-2 px-3 rounded-xl border-none outline-none"
                                >
                                    <option value={14}>{t('load.days_14')}</option>
                                    <option value={28}>{t('load.days_28')}</option>
                                    <option value={60}>{t('load.days_60')}</option>
                                </select>
                            </div>
                            <LoadEvolutionChart data={processedData} />
                        </div>

                        {/* Chart 2: ACWR & Wellness */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-white dark:bg-zinc-900 p-6 rounded-[2.5rem] shadow-sm border border-slate-200 dark:border-zinc-800">
                                <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white mb-4">{t('load.team_acwr_risk')}</h3>
                                <ACWRChart data={processedData} />
                            </div>
                            <div className="bg-white dark:bg-zinc-900 p-6 rounded-[2.5rem] shadow-sm border border-slate-200 dark:border-zinc-800">
                                <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white mb-4">{t('load.team_wellness_trend')}</h3>
                                <WellnessTrendChart data={processedData} />
                            </div>
                        </div>

                    </div>
                </div>
            </main>
        </div>
    )
}
