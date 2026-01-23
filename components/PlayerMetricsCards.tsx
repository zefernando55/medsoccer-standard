'use client'

import { useState, useEffect } from 'react'
import { Activity, Dumbbell, ClipboardList, TrendingUp } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'

interface PlayerMetricsCardsProps {
    wellness: number
    acuteChronicRatio: number
    monthlySessions: number
    gymVolume: number
}

export default function PlayerMetricsCards({ wellness, acuteChronicRatio, monthlySessions, gymVolume }: PlayerMetricsCardsProps) {
    const { t } = useI18n()
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    // Helper for colors
    const getWellnessColor = (val: number) => {
        if (val >= 4) return 'text-success bg-success/10'
        if (val >= 3) return 'text-warning bg-warning/10'
        return 'text-danger bg-danger/10'
    }

    const getRatioColor = (val: number) => {
        // Optimal zone usually 0.8 - 1.3
        if (val >= 0.8 && val <= 1.3) return 'text-success bg-success/10'
        if ((val > 1.3 && val < 1.5) || (val < 0.8 && val > 0.6)) return 'text-warning bg-warning/10'
        return 'text-danger bg-danger/10'
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

            {/* 1. Media Wellness Diario (0-5) */}
            <div className="card p-4 flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${getWellnessColor(wellness)}`}>
                    <Activity className="w-6 h-6" />
                </div>
                <div>
                    <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t('players.metrics.wellness_daily')}</p>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-text-primary">{wellness.toFixed(1)}</span>
                        <span className="text-xs text-text-secondary">/ 5.0</span>
                    </div>
                </div>
            </div>

            {/* 2. Ratio Agudo/Crónico (0.0 - 2.0+) */}
            <div className="card p-4 flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${getRatioColor(acuteChronicRatio)}`}>
                    <TrendingUp className="w-6 h-6" />
                </div>
                <div>
                    <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t('players.metrics.ratio_ac')}</p>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-text-primary">{acuteChronicRatio.toFixed(2)}</span>
                        <span className="text-xs text-text-secondary">{t('players.metrics.load')}</span>
                    </div>
                </div>
            </div>

            {/* 3. Volumen Gimnasio (kg) */}
            <div className="card p-4 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-indigo-500/10 text-indigo-500">
                    <Dumbbell className="w-6 h-6" />
                </div>
                <div>
                    <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t('players.metrics.gym_volume')}</p>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-text-primary">
                            {mounted ? gymVolume.toLocaleString() : gymVolume}
                        </span>
                        <span className="text-xs text-text-secondary">kg</span>
                    </div>
                </div>
            </div>

            {/* 4. Sesiones Mes */}
            <div className="card p-4 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-primary/10 text-primary">
                    <ClipboardList className="w-6 h-6" />
                </div>
                <div>
                    <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{t('players.metrics.sessions_month')}</p>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-text-primary">{monthlySessions}</span>
                        <span className="text-xs text-text-secondary">{t('players.metrics.total')}</span>
                    </div>
                </div>
            </div>

        </div>
    )
}
