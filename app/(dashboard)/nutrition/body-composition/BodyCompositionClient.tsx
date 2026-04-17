'use client'

import { useState, useMemo } from 'react'
import { Scale, TrendingUp, User, Plus, UploadCloud, Edit2, Trash2, AlertTriangle, AlertCircle, CheckCircle2, X, Loader2 } from 'lucide-react'
import dynamic from 'next/dynamic'
const ResponsiveContainer = dynamic(() => import('recharts').then(m => m.ResponsiveContainer), { ssr: false })
const BarChart = dynamic(() => import('recharts').then(m => m.BarChart), { ssr: false })
const Bar = dynamic(() => import('recharts').then(m => m.Bar), { ssr: false })
const XAxis = dynamic(() => import('recharts').then(m => m.XAxis), { ssr: false })
const YAxis = dynamic(() => import('recharts').then(m => m.YAxis), { ssr: false })
const CartesianGrid = dynamic(() => import('recharts').then(m => m.CartesianGrid), { ssr: false })
const Tooltip = dynamic(() => import('recharts').then(m => m.Tooltip), { ssr: false })
const Legend = dynamic(() => import('recharts').then(m => m.Legend), { ssr: false })
import { format } from 'date-fns'
import { es, enUS, fr, ru } from 'date-fns/locale'
import { useRouter } from 'next/navigation'
import ImportBodyCompositionModal from '@/components/ImportBodyCompositionModal'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'

const localeMap: { [key: string]: any } = {
    es,
    en: enUS,
    fr,
    ru
}

interface Props {
    bodyComposition: any[]
    players: any[]
}

export default function BodyCompositionClient({ bodyComposition, players }: Props) {
    const { t, language } = useI18n()
    const currentLocale = localeMap[language] || es
    const router = useRouter()
    const supabase = createClient()
    const [isImportModalOpen, setIsImportModalOpen] = useState(false)
    const [isPlayerModalOpen, setIsPlayerModalOpen] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const [loadingId, setLoadingId] = useState<string | null>(null)

    const handleDelete = async (id: string) => {
        if (!confirm(t('nutrition.body_composition_mod.confirm_delete'))) return

        setLoadingId(id)
        try {
            const { error } = await supabase
                .from('body_composition')
                .delete()
                .eq('id', id)

            if (error) throw error

            router.refresh()
        } catch (error: any) {
            console.error('Error deleting record:', error)
            alert(t('common.error') + ': ' + error.message)
        } finally {
            setLoadingId(null)
        }
    }
    // ... (rest of useMemos omitted for brevity in instruction, but keep them in final)
    // --- Latest record per player ---
    const latestPerPlayer = useMemo(() => {
        const map: Record<string, any> = {}
        bodyComposition.forEach(r => {
            if (!map[r.player_id] || new Date(r.assessment_date) > new Date(map[r.player_id].assessment_date)) {
                map[r.player_id] = r
            }
        })
        return Object.values(map)
    }, [bodyComposition])

    // --- Chart data: monthly averages ---
    const chartData = useMemo(() => {
        const monthly: Record<string, { carter: number[], faulkner: number[], sum: number[] }> = {}
        bodyComposition.forEach(r => {
            if (!r.assessment_date) return
            const key = r.assessment_date.substring(0, 7)
            if (!monthly[key]) monthly[key] = { carter: [], faulkner: [], sum: [] }
            if (r.carter_fat_percent) monthly[key].carter.push(Number(r.carter_fat_percent))
            if (r.faulkner_fat_percent) monthly[key].faulkner.push(Number(r.faulkner_fat_percent))
            if (r.skinfold_sum) monthly[key].sum.push(Number(r.skinfold_sum))
        })
        const avg = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0
        return Object.keys(monthly).sort().map(key => ({
            name: format(new Date(key + '-01'), 'MMM yy', { locale: currentLocale }),
            carter: parseFloat(avg(monthly[key].carter).toFixed(2)),
            faulkner: parseFloat(avg(monthly[key].faulkner).toFixed(2)),
            sum: parseFloat(avg(monthly[key].sum).toFixed(1)),
        }))
    }, [bodyComposition])

    // --- Alerts ---
    const alerts = useMemo(() => {
        return latestPerPlayer
            .map(r => {
                const player = players.find(p => p.id === r.player_id)
                const pct = Number(r.faulkner_fat_percent)
                if (!pct || !player) return null
                if (pct > 10.5) return { player, record: r, level: 'red' as const, pct }
                if (pct >= 10 && pct <= 10.5) return { player, record: r, level: 'yellow' as const, pct }
                return null
            })
            .filter(Boolean) as { player: any, record: any, level: 'red' | 'yellow', pct: number }[]
    }, [latestPerPlayer, players])

    // --- Table rows ---
    const tableRows = useMemo(() => {
        return latestPerPlayer
            .map(r => ({ record: r, player: players.find(p => p.id === r.player_id) }))
            .filter(x => x.player)
            .sort((a, b) => {
                const numA = a.player.number ?? 999
                const numB = b.player.number ?? 999
                return numA - numB
            })
    }, [latestPerPlayer, players])

    // --- Player modal filter ---
    const filteredPlayers = useMemo(() =>
        players.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase())),
        [players, searchQuery]
    )

    const handleSelectPlayer = (playerId: string) => {
        setIsPlayerModalOpen(false)
        router.push(`/assessments/new?player=${playerId}&type=body`)
    }

    const noData = <span className="text-muted-foreground">—</span>

    return (
        <div className="space-y-6 animate-in fade-in duration-500">

            {/* Action Buttons */}
            <div className="flex justify-end gap-3">
                <button
                    onClick={() => setIsImportModalOpen(true)}
                    className="px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-emerald-700 transition-colors shadow-lg flex items-center gap-2"
                >
                    <UploadCloud size={14} /> {t('nutrition.body_composition_mod.import_btn')}
                </button>
                <button
                    onClick={() => setIsPlayerModalOpen(true)}
                    className="px-4 py-2.5 bg-primary text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-primary/90 transition-colors shadow-lg flex items-center gap-2"
                >
                    <Plus size={14} /> {t('nutrition.body_composition_mod.new_record')}
                </button>
            </div>

            {/* TOP ROW: 2 charts + alerts card */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                {/* Chart 1: % Graso */}
                <div className="bg-card border border-border rounded-[1.5rem] p-4 shadow-soft">
                    <h3 className="font-black text-foreground text-[10px] uppercase tracking-widest flex items-center gap-1.5 mb-1">
                        <TrendingUp className="w-3.5 h-3.5 text-primary" /> {t('nutrition.body_composition_mod.fat_chart_title')}
                    </h3>
                    <p className="text-[9px] text-muted-foreground mb-3 uppercase tracking-wider">{t('nutrition.body_composition_mod.fat_chart_subtitle')}</p>
                    {chartData.length === 0 ? (
                        <div className="h-[160px] flex items-center justify-center text-muted-foreground text-xs">{t('common.no_data')}</div>
                    ) : (
                        <ResponsiveContainer width="100%" height={160}>
                            <BarChart data={chartData} barGap={2} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9 }} unit="%" />
                                <Tooltip
                                    contentStyle={{ borderRadius: '10px', fontSize: '11px', border: '1px solid hsl(var(--border))' }}
                                    formatter={(v: any, name: string) => [`${v}%`, name === 'carter' ? 'Carter' : 'Faulkner']}
                                />
                                <Legend iconSize={8} wrapperStyle={{ fontSize: '9px' }} formatter={(v) => v === 'carter' ? 'Carter' : 'Faulkner'} />
                                <Bar dataKey="carter" fill="#3b82f6" radius={[3, 3, 0, 0]} barSize={12} name="carter" />
                                <Bar dataKey="faulkner" fill="#10b981" radius={[3, 3, 0, 0]} barSize={12} name="faulkner" />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </div>

                {/* Chart 2: Sumatoria */}
                <div className="bg-card border border-border rounded-[1.5rem] p-4 shadow-soft">
                    <h3 className="font-black text-foreground text-[10px] uppercase tracking-widest flex items-center gap-1.5 mb-1">
                        <Scale className="w-3.5 h-3.5 text-violet-500" /> {t('nutrition.body_composition_mod.sum_chart_title')}
                    </h3>
                    <p className="text-[9px] text-muted-foreground mb-3 uppercase tracking-wider">{t('nutrition.body_composition_mod.sum_chart_subtitle')}</p>
                    {chartData.length === 0 ? (
                        <div className="h-[160px] flex items-center justify-center text-muted-foreground text-xs">Sin datos</div>
                    ) : (
                        <ResponsiveContainer width="100%" height={160}>
                            <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9 }} unit="mm" />
                                <Tooltip
                                    contentStyle={{ borderRadius: '10px', fontSize: '11px', border: '1px solid hsl(var(--border))' }}
                                    formatter={(v: any) => [`${v} mm`, t('nutrition.body_composition_mod.table.sum_folds')]}
                                />
                                <Bar dataKey="sum" fill="#8b5cf6" radius={[3, 3, 0, 0]} barSize={24} />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </div>

                {/* Alerts Card */}
                <div className="bg-card border border-border rounded-[1.5rem] p-4 shadow-soft flex flex-col">
                    <h3 className="font-black text-foreground text-[10px] uppercase tracking-widest flex items-center gap-1.5 mb-3">
                        <AlertTriangle className="w-3.5 h-3.5 text-warning" /> {t('nutrition.body_composition_mod.alerts_title')}
                    </h3>

                    {alerts.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center gap-2 py-4">
                            <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                            <p className="text-xs font-bold text-emerald-600 text-center">{t('nutrition.body_composition_mod.optimal_msg')}</p>
                            <p className="text-[10px] text-muted-foreground text-center">{t('nutrition.body_composition_mod.optimal_sub')}</p>
                        </div>
                    ) : (
                        <div className="flex-1 overflow-y-auto space-y-2 max-h-[180px] pr-1">
                            {alerts
                                .sort((a, b) => b.pct - a.pct)
                                .map(({ player, level, pct, record }) => (
                                    <div
                                        key={player.id}
                                        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-bold group relative ${level === 'red'
                                            ? 'bg-red-500/10 border-red-500/20 text-red-700 dark:text-red-400'
                                            : 'bg-yellow-500/10 border-yellow-500/20 text-yellow-700 dark:text-yellow-400'
                                            }`}
                                    >
                                        <div className="flex flex-1 items-center gap-2 truncate">
                                            {level === 'red'
                                                ? <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                                : <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                                            }
                                            <span className="truncate">{player.name.split(' ')[0]}</span>
                                            <span className="font-black tabular-nums">{pct.toFixed(1)}%</span>
                                        </div>

                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => router.push(`/assessments/new?player=${player.id}&type=body&date=${record.assessment_date}`)}
                                                className="p-1 hover:bg-black/10 rounded-md"
                                                title={t('common.edit')}
                                            >
                                                <Edit2 size={12} />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(record.id)}
                                                className="p-1 hover:bg-black/10 rounded-md text-red-600"
                                                disabled={loadingId === record.id}
                                                title={t('common.delete')}
                                            >
                                                {loadingId === record.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                                            </button>
                                        </div>
                                    </div>
                                ))
                            }
                        </div>
                    )}

                    <div className="mt-3 pt-3 border-t border-border flex flex-col gap-1">
                        <span className="text-[9px] text-muted-foreground flex items-center gap-1 font-bold uppercase tracking-wider">
                            <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block flex-shrink-0" /> 10–10.5% {t('nutrition.body_composition_mod.attention')}
                        </span>
                        <span className="text-[9px] text-muted-foreground flex items-center gap-1 font-bold uppercase tracking-wider">
                            <span className="w-2 h-2 rounded-full bg-red-500 inline-block flex-shrink-0" /> &gt;10.5% {t('nutrition.body_composition_mod.critical')}
                        </span>
                    </div>
                </div>
            </div>

            {/* TABLE: Player list */}
            <div className="bg-card border border-border rounded-[2rem] overflow-hidden shadow-soft">
                <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between">
                    <h3 className="font-black text-sm text-foreground flex items-center gap-2">
                        <User className="w-4 h-4 text-muted-foreground" /> {t('nutrition.body_composition_mod.last_assessment_title')}
                    </h3>
                    <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">{tableRows.length} {t('nutrition.body_composition_mod.players_count')}</span>
                </div>

                {tableRows.length === 0 ? (
                    <div className="p-12 text-center text-muted-foreground">
                        <Scale className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="font-bold text-sm">{t('nutrition.body_composition_mod.no_records')}</p>
                        <p className="text-xs mt-1">{t('nutrition.body_composition_mod.no_records_sub')}</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-[10px] uppercase bg-muted/40 text-muted-foreground font-black tracking-wider border-b border-border">
                                <tr>
                                    <th className="px-5 py-3">{t('nutrition.body_composition_mod.table.player')}</th>
                                    <th className="px-4 py-3 text-center">{t('nutrition.body_composition_mod.table.date')}</th>
                                    <th className="px-4 py-3 text-center">{t('nutrition.body_composition_mod.table.weight')}</th>
                                    <th className="px-4 py-3 text-center">{t('nutrition.body_composition_mod.table.sum_folds')}</th>
                                    <th className="px-4 py-3 text-center">{t('nutrition.body_composition_mod.table.carter')}</th>
                                    <th className="px-4 py-3 text-center">{t('nutrition.body_composition_mod.table.faulkner')}</th>
                                    <th className="px-4 py-3 text-center">{t('nutrition.body_composition_mod.table.muscle')}</th>
                                    <th className="px-6 py-3 text-center">{t('nutrition.body_composition_mod.table.actions')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {tableRows.map(({ record, player }) => {
                                    const faulknerPct = Number(record.faulkner_fat_percent)
                                    const alertLevel = faulknerPct > 10.5 ? 'red' : faulknerPct >= 10 ? 'yellow' : null
                                    const musclePct = record.faulkner_muscle_percent || record.carter_muscle_percent

                                    return (
                                        <tr key={record.id} className="hover:bg-muted/30 transition-colors">
                                            {/* Player */}
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-7 h-7 rounded-full bg-muted overflow-hidden flex-shrink-0 flex items-center justify-center border border-border">
                                                        {player.photo_url
                                                            ? <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                                            : <span className="text-[9px] font-black text-muted-foreground">{player.number ?? player.name.charAt(0)}</span>
                                                        }
                                                    </div>
                                                    <div>
                                                        <p className="font-black text-xs text-foreground leading-tight">{player.name}</p>
                                                        <p className="text-[9px] text-muted-foreground">#{player.number}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Date */}
                                            <td className="px-4 py-3 text-center text-xs text-muted-foreground font-medium">
                                                {record.assessment_date
                                                    ? format(new Date(record.assessment_date), 'dd/MM/yy', { locale: es })
                                                    : noData}
                                            </td>

                                            {/* Weight */}
                                            <td className="px-4 py-3 text-center font-black text-xs">
                                                {record.weight ? Number(record.weight).toFixed(1) : noData}
                                            </td>

                                            {/* Skinfold Sum */}
                                            <td className="px-4 py-3 text-center font-black text-xs">
                                                {record.skinfold_sum ? Number(record.skinfold_sum).toFixed(1) : noData}
                                            </td>

                                            {/* Carter % */}
                                            <td className="px-4 py-3 text-center">
                                                <span className="font-black text-xs text-blue-600 dark:text-blue-400">
                                                    {record.carter_fat_percent ? `${Number(record.carter_fat_percent).toFixed(1)}%` : noData}
                                                </span>
                                            </td>

                                            {/* Faulkner % */}
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-black text-xs ${alertLevel === 'red'
                                                    ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                                                    : alertLevel === 'yellow'
                                                        ? 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400'
                                                        : 'text-emerald-600 dark:text-emerald-400'
                                                    }`}>
                                                    {alertLevel === 'red' && <AlertCircle className="w-3 h-3" />}
                                                    {alertLevel === 'yellow' && <AlertTriangle className="w-3 h-3" />}
                                                    {record.faulkner_fat_percent ? `${Number(record.faulkner_fat_percent).toFixed(1)}%` : noData}
                                                </span>
                                            </td>

                                            {/* Muscle % */}
                                            <td className="px-4 py-3 text-center">
                                                <span className="font-black text-xs text-violet-600 dark:text-violet-400">
                                                    {musclePct ? `${Number(musclePct).toFixed(1)}%` : noData}
                                                </span>
                                            </td>

                                            {/* Actions */}
                                            <td className="px-6 py-3 text-center">
                                                <div className="flex justify-center items-center gap-1">
                                                    <button
                                                        onClick={() => router.push(`/assessments/new?player=${player.id}&type=body&date=${record.assessment_date}`)}
                                                        className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-primary transition-colors"
                                                        title={t('common.edit')}
                                                    >
                                                        <Edit2 size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(record.id)}
                                                        className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-red-500 transition-colors"
                                                        disabled={loadingId === record.id}
                                                        title={t('common.delete')}
                                                    >
                                                        {loadingId === record.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Import Modal */}
            <ImportBodyCompositionModal
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
                players={players}
                onSuccess={() => router.refresh()}
            />

            {/* Player Selector Modal */}
            {isPlayerModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-card w-full max-w-md rounded-[2rem] shadow-2xl border border-border animate-in zoom-in-95 duration-300 overflow-hidden">
                        <div className="p-5 border-b border-border flex justify-between items-center">
                            <div>
                                <h2 className="text-lg font-black text-foreground">{t('nutrition.body_composition_mod.player_modal.title')}</h2>
                                <p className="text-xs text-muted-foreground mt-0.5">{t('nutrition.body_composition_mod.player_modal.subtitle')}</p>
                            </div>
                            <button onClick={() => { setIsPlayerModalOpen(false); setSearchQuery('') }} className="p-2 hover:bg-muted rounded-xl transition-colors">
                                <X size={18} className="text-muted-foreground" />
                            </button>
                        </div>
                        <div className="p-4 border-b border-border">
                            <input
                                type="text"
                                placeholder={t('common.search')}
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="w-full bg-muted border-none rounded-xl px-4 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-primary"
                                autoFocus
                            />
                        </div>
                        <div className="overflow-y-auto max-h-[50vh] p-3 space-y-1">
                            {filteredPlayers.length === 0 && (
                                <p className="text-center text-muted-foreground text-sm py-8">{t('common.no_data')}</p>
                            )}
                            {filteredPlayers.map(player => (
                                <button
                                    key={player.id}
                                    onClick={() => handleSelectPlayer(player.id)}
                                    className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-muted transition-colors text-left group"
                                >
                                    <div className="w-9 h-9 rounded-full bg-muted overflow-hidden flex-shrink-0 flex items-center justify-center border border-border">
                                        {player.photo_url
                                            ? <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                            : <span className="text-xs font-black text-muted-foreground">{player.number || player.name.charAt(0)}</span>
                                        }
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-black text-sm text-foreground">{player.name}</p>
                                        <p className="text-[10px] text-muted-foreground">#{player.number} · {player.position}</p>
                                    </div>
                                    <Scale className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
