'use client'

import Link from 'next/link'
import Image from 'next/image'
import { Calendar, AlertTriangle, Bell, Activity } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'

interface PlayerCardProps {
    player: {
        id: string
        name: string
        number: number | null
        position: string | null
        photo_url: string | null
        status: string
    }
    activeIncidents?: any[]
    todayWellness?: any
}

export default function PlayerCard({ player, activeIncidents = [], todayWellness }: PlayerCardProps) {
    const supabase = createClient()
    const { t } = useI18n()
    const [latestTreatment, setLatestTreatment] = useState<Date | null>(null)

    const activeAlerts = [
        ...(activeIncidents?.map(inc => `${inc.title}: ${inc.description || ''}`) || []),
        ...((todayWellness?.pain_level || 0) >= 4 ? [(t('players.card.short_pain' as any) || 'Dolor alto') + ': ' + todayWellness.pain_level + '/5'] : [])
    ]

    useEffect(() => {
        getLatestTreatment()
    }, [player.id])

    const getLatestTreatment = async () => {
        const { data } = await supabase
            .from('treatments')
            .select('treatment_date')
            .eq('player_id', player.id)
            .is('deleted_at', null)
            .order('treatment_date', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (data) {
            setLatestTreatment(new Date(data.treatment_date))
        }
    }

    const getStatusConfig = (status: string) => {
        if (status === 'duda') {
            return {
                color: 'text-amber-600 bg-amber-500/10 border-amber-500/20',
                label: t('players.card.doubt'),
                dot: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)] animate-pulse'
            }
        }

        if (status === 'disponible' || status === 'return_to_play' || status === 'return_to_performance' || status === 'alta_competitiva') {
            return {
                color: 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20',
                label: t('players.card.available'),
                dot: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
            }
        }

        return {
            color: 'text-rose-600 bg-rose-500/10 border-rose-500/20',
            label: t('players.card.injured'),
            dot: 'bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'
        }
    }

    const statusConfig = getStatusConfig(player.status)

    let wellnessScore = null
    let wellnessColorClass = 'bg-slate-100 text-slate-400'

    if (todayWellness) {
        const sleep = todayWellness.sleep_quality || 3
        const stress = 6 - (todayWellness.stress_level || 3)
        const fatigue = 6 - (todayWellness.fatigue_level || 3)
        const pain = 6 - (todayWellness.pain_level || 3)
        const mood = todayWellness.mood_level || 3

        const avg = (sleep + stress + fatigue + pain + mood) / 5
        wellnessScore = avg.toFixed(1)

        if (avg >= 4) wellnessColorClass = 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 shadow-emerald-500/5'
        else if (avg >= 3) wellnessColorClass = 'bg-amber-500/10 text-amber-600 border-amber-500/20 shadow-amber-500/5'
        else wellnessColorClass = 'bg-rose-500/10 text-rose-600 border-rose-500/20 shadow-rose-500/5'
    }

    return (
        <Link href={`/players/${player.id}`} className="block h-full transition-transform hover:-translate-y-2 duration-300">
            <div className="premium-card relative group h-full flex flex-col p-6 overflow-visible">
                <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-12 -mt-12 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                {/* Status Indicator (Top Left) */}
                <div className="absolute top-4 left-4 z-20 group/wellness">
                    {todayWellness ? (
                        <div className={`w-9 h-9 rounded-2xl flex items-center justify-center text-[11px] font-black border backdrop-blur-md shadow-lg ${wellnessColorClass} cursor-help transition-transform hover:scale-110`}>
                            {wellnessScore}
                        </div>
                    ) : (
                        <div className="w-9 h-9 rounded-2xl flex items-center justify-center bg-muted/30 border border-border/50 text-muted-foreground/30 animate-pulse">
                            ?
                        </div>
                    )}

                    {todayWellness && (
                        <div className="absolute left-0 bottom-full mb-3 w-64 bg-background/80 backdrop-blur-xl border border-white/20 shadow-2xl rounded-3xl p-5 text-xs opacity-0 group-hover/wellness:opacity-100 transition-all z-[100] pointer-events-none scale-95 group-hover/wellness:scale-100 origin-bottom-left duration-300">
                            <h4 className="font-black text-foreground mb-4 border-b border-border/50 pb-3 flex items-center gap-2 uppercase tracking-widest text-[10px]">
                                <Activity className="w-4 h-4 text-primary" />
                                {t('players.card.wellness_today')}
                            </h4>
                            <div className="space-y-3">
                                {[
                                    { label: t('players.card.sleep'), value: todayWellness.sleep_quality },
                                    { label: t('players.card.stress'), value: todayWellness.stress_level },
                                    { label: t('players.card.fatigue'), value: todayWellness.fatigue_level },
                                    { label: t('players.card.pain'), value: todayWellness.pain_level },
                                    { label: t('players.card.mood' as any) || 'Humor', value: todayWellness.mood_level || 3 }
                                ].map((stat) => (
                                    <div key={stat.label} className="flex flex-col gap-1.5">
                                        <div className="flex justify-between items-center">
                                            <span className="text-muted-foreground font-black uppercase tracking-tighter text-[9px]">{stat.label}</span>
                                            <span className="font-black text-[9px] text-foreground">{stat.value}/5</span>
                                        </div>
                                        <div className="w-full h-1 bg-muted rounded-full overflow-hidden shadow-inner">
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

                {/* Incidence Bell (Top Right) */}
                {activeAlerts.length > 0 && (
                    <div className="absolute top-4 right-4 z-20 group/bell">
                        <div className="bg-rose-500/10 rounded-2xl p-2.5 shadow-lg border border-rose-500/20 cursor-pointer hover:bg-rose-500/20 transition-all hover:scale-110 active:scale-95 group-hover:rotate-12">
                            <Bell className="h-4 w-4 text-rose-500 fill-rose-500 animate-pulse" />
                        </div>
                        <div className="absolute right-0 bottom-full mb-3 w-72 bg-background/80 backdrop-blur-xl border border-rose-500/20 shadow-2xl rounded-3xl p-5 text-xs text-muted-foreground opacity-0 group-hover/bell:opacity-100 transition-all z-[100] pointer-events-none scale-95 group-hover/bell:scale-100 origin-bottom-right duration-300">
                            <p className="font-black text-rose-600 mb-4 flex items-center gap-2 border-b border-rose-500/10 pb-3 uppercase tracking-widest text-[10px]">
                                <AlertTriangle className="w-4 h-4" />
                                {t('players.card.active_incidents')}:
                            </p>
                            <ul className="space-y-3">
                                {activeAlerts.map((alert, i) => (
                                    <li key={i} className="bg-rose-500/5 p-3 rounded-2xl border border-rose-500/10 text-foreground font-black tracking-tight leading-normal shadow-sm">
                                        {alert}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )}

                {/* Player Photo */}
                <div className="flex justify-center mb-6 mt-4 relative z-10">
                    <div className="relative">
                        <div className="w-28 h-28 rounded-full bg-muted overflow-hidden border-4 border-white dark:border-zinc-800 shadow-[0_10px_30px_rgba(0,0,0,0.1)] relative group-hover:scale-105 transition-transform duration-500">
                            {player.photo_url ? (
                                <Image
                                    src={player.photo_url}
                                    alt={player.name}
                                    fill
                                    className="object-cover"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-4xl font-black text-muted-foreground opacity-30">
                                    {player.name.charAt(0)}
                                </div>
                            )}
                        </div>
                        <div className={`absolute bottom-1 right-1 w-7 h-7 rounded-full border-4 border-white dark:border-zinc-800 shadow-xl transition-all duration-300 ${statusConfig.dot}`} />
                    </div>
                </div>

                {/* Player Info */}
                <div className="text-center flex-1 flex flex-col relative z-10">
                    <h3 className="font-black text-foreground text-lg tracking-tight leading-tight group-hover:text-primary transition-colors duration-300 line-clamp-2 px-2 min-h-[2.5rem] flex items-center justify-center">
                        {player.name}
                    </h3>
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mt-2 mb-4 opacity-40 italic">
                        #{player.number || '-'} • {player.position || '—'}
                    </p>

                    <div className="mt-auto pt-2 flex flex-col items-center gap-4">
                        <span className={`inline-flex items-center px-4 py-1.5 rounded-xl text-[9px] font-black tracking-widest uppercase border shadow-sm transition-all duration-300 ${statusConfig.color} group-hover:shadow-md`}>
                            {statusConfig.label}
                        </span>

                        {latestTreatment && (
                            <div className="flex items-center justify-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-muted-foreground opacity-30 mt-1">
                                <Calendar className="h-3 w-3" />
                                <span>
                                    {latestTreatment.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Link>
    )
}
