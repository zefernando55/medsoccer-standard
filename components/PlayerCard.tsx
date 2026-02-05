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
        status: string // Relaxed type to allow string from DB, we validate in component
    }
    activeIncidents?: any[]
    todayWellness?: any
}

export default function PlayerCard({ player, activeIncidents = [], todayWellness }: PlayerCardProps) {
    const supabase = createClient()
    const { t } = useI18n()
    const [latestTreatment, setLatestTreatment] = useState<Date | null>(null)

    // Generate alerts synchronously
    const activeAlerts = [
        ...(activeIncidents?.map(inc => `${inc.title}: ${inc.description || ''}`) || []),
        // Only show wellness alert if pain is high (ignore general notes for bell)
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
            .single()

        if (data) {
            setLatestTreatment(new Date(data.treatment_date))
        }
    }



    // Status Mapping Logic
    const getStatusConfig = (status: string) => {
        // AMBER - Doubt
        if (status === 'duda') {
            return {
                color: 'text-amber-600 dark:text-amber-500 bg-amber-500/10',
                label: t('players.card.doubt'),
                dot: 'bg-amber-500 animate-pulse'
            }
        }

        // GREEN - Available
        if (status === 'disponible' || status === 'return_to_play' || status === 'return_to_performance' || status === 'alta_competitiva') {
            return {
                color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
                label: t('players.card.available'),
                dot: 'bg-emerald-500'
            }
        }

        // RED - Injured (default for all other states)
        return {
            color: 'text-rose-600 dark:text-rose-400 bg-rose-500/10',
            label: t('players.card.injured'),
            dot: 'bg-rose-500'
        }
    }

    const statusConfig = getStatusConfig(player.status)

    // Wellness Logic
    let wellnessScore = null
    let wellnessColorClass = 'bg-gray-100 text-gray-400'

    if (todayWellness) {
        // Normalize: Sleep (Higher is better), Others (Lower is better -> Invert)
        // Scale 1-5.
        const sleep = todayWellness.sleep_quality || 3
        const stress = 6 - (todayWellness.stress_level || 3) // 1->5, 5->1
        const fatigue = 6 - (todayWellness.fatigue_level || 3)
        const pain = 6 - (todayWellness.pain_level || 3)

        const mood = todayWellness.mood_level || 3

        const avg = (sleep + stress + fatigue + pain + mood) / 5
        wellnessScore = avg.toFixed(1)

        if (avg >= 4) wellnessColorClass = 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
        else if (avg >= 3) wellnessColorClass = 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
        else wellnessColorClass = 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
    }

    return (
        <Link href={`/players/${player.id}`} className="block h-full">
            <div className="card-hover relative group h-full flex flex-col p-4">

                {/* Wellness Indicator (Top Left) */}
                <div className="absolute top-3 left-3 z-20 group/wellness">
                    {todayWellness ? (
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border ${wellnessColorClass} cursor-help`}>
                            {wellnessScore}
                        </div>
                    ) : (
                        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-muted border border-border text-muted-foreground/30 animate-pulse">
                            ?
                        </div>
                    )}

                    {/* Wellness Tooltip */}
                    {todayWellness && (
                        <div className="absolute left-0 bottom-full mb-2 w-56 bg-white dark:bg-zinc-900 border border-border shadow-2xl rounded-2xl p-4 text-xs opacity-0 group-hover/wellness:opacity-100 transition-all z-50 pointer-events-none scale-95 group-hover/wellness:scale-100 origin-bottom-left duration-200">
                            <h4 className="font-bold text-foreground mb-3 border-b border-border pb-2 flex items-center gap-2">
                                <Activity className="w-4 h-4 text-primary" />
                                {t('players.card.wellness_today')}
                            </h4>
                            <div className="space-y-2">
                                {[
                                    { label: t('players.card.sleep'), value: todayWellness.sleep_quality },
                                    { label: t('players.card.stress'), value: todayWellness.stress_level },
                                    { label: t('players.card.fatigue'), value: todayWellness.fatigue_level },
                                    { label: t('players.card.pain'), value: todayWellness.pain_level },
                                    { label: t('players.card.mood' as any) || 'Humor', value: todayWellness.mood_level || 3 }
                                ].map((stat) => (
                                    <div key={stat.label} className="flex justify-between items-center">
                                        <span className="text-muted-foreground font-medium">{stat.label}:</span>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${stat.label === 'Sueño' || stat.label === 'Humor' || stat.label === 'Ánimo'
                                                        ? (stat.value >= 4 ? 'bg-emerald-500' : stat.value >= 3 ? 'bg-amber-500' : 'bg-rose-500')
                                                        : (stat.value <= 2 ? 'bg-emerald-500' : stat.value <= 3 ? 'bg-amber-500' : 'bg-rose-500')
                                                        }`}
                                                    style={{ width: `${(stat.value / 5) * 100}%` }}
                                                />
                                            </div>
                                            <span className="font-bold text-[10px] w-6 text-right">{stat.value}/5</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Incidence Bell (Top Right) */}

                {/* Incidence Bell */}
                {activeAlerts.length > 0 && (
                    <div className="absolute top-3 right-3 z-10 group/bell">
                        <div className="bg-card rounded-full p-1.5 shadow-sm border border-rose-500/20 cursor-pointer hover:bg-rose-500/10 transition-colors">
                            <Bell className="h-4 w-4 text-rose-500 fill-rose-500 animate-pulse" />
                        </div>
                        {/* Custom Tooltip */}
                        <div className="absolute right-0 bottom-full mb-2 w-64 bg-white dark:bg-zinc-900 border border-border shadow-2xl rounded-2xl p-4 text-xs text-muted-foreground opacity-0 group-hover/bell:opacity-100 transition-all z-50 pointer-events-none scale-95 group-hover/bell:scale-100 origin-bottom-right duration-200">
                            <p className="font-bold text-rose-500 mb-3 flex items-center gap-2 border-b border-rose-500/10 pb-2">
                                <AlertTriangle className="w-4 h-4" />
                                {t('players.card.active_incidents')}:
                            </p>
                            <ul className="space-y-2">
                                {activeAlerts.map((alert, i) => (
                                    <li key={i} className="bg-rose-500/5 p-2.5 rounded-xl border border-rose-500/10 text-foreground font-medium leading-relaxed">
                                        {alert}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )}

                {/* Player Photo */}
                <div className="flex justify-center mb-4">
                    <div className="relative">
                        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center overflow-hidden border-2 border-primary/20">
                            {player.photo_url ? (
                                <Image
                                    src={player.photo_url}
                                    alt={player.name}
                                    width={96}
                                    height={96}
                                    className="object-cover w-full h-full"
                                />
                            ) : (
                                <span className="text-3xl font-bold text-primary">
                                    {player.name.charAt(0)}
                                </span>
                            )}
                        </div>
                        {/* Status Dot Indicator */}
                        <div className={`absolute bottom-1 right-1 w-5 h-5 rounded-full border-2 border-card shadow-sm ${statusConfig.dot}`} />
                    </div>
                </div>

                {/* Player Info */}
                <div className="text-center flex-1 flex flex-col">
                    <h3 className="font-bold text-foreground text-lg truncate px-2">
                        {player.name}
                    </h3>
                    <p className="text-muted-foreground text-sm mt-1 mb-3">
                        #{player.number || '-'} • {player.position || '—'}
                    </p>

                    <div className="mt-auto">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide uppercase ${statusConfig.color}`}>
                            {statusConfig.label}
                        </span>

                        {latestTreatment && (
                            <div className="mt-3 flex items-center justify-center gap-1 text-[10px] text-muted-foreground/70">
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
