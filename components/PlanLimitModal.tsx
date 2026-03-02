'use client'

import { X, TrendingUp, Zap, Star } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { type PlanName, PLAN_DISPLAY_NAMES, PLAN_PRICES } from '@/lib/plans'

interface PlanLimitModalProps {
    isOpen: boolean
    onClose: () => void
    type: 'players' | 'staff'
    currentPlan: PlanName
    currentLimit: number
}

const UPGRADE_INFO: Record<PlanName, { icon: any; color: string; nextPlan?: PlanName; nextLimit: number }> = {
    basico: {
        icon: Zap,
        color: 'text-blue-500',
        nextPlan: 'avanzado',
        nextLimit: 50,
    },
    avanzado: {
        icon: TrendingUp,
        color: 'text-purple-500',
        nextPlan: 'profesional',
        nextLimit: 150,
    },
    profesional: {
        icon: Star,
        color: 'text-amber-500',
        nextPlan: undefined,
        nextLimit: 150,
    },
}

export default function PlanLimitModal({
    isOpen,
    onClose,
    type,
    currentPlan,
    currentLimit,
}: PlanLimitModalProps) {
    const { t } = useI18n()

    if (!isOpen) return null

    const info = UPGRADE_INFO[currentPlan]
    const Icon = info.icon
    const limitLabel = type === 'players' ? t('plans.limit_type_players') : t('plans.limit_type_staff')
    const planLabel = PLAN_DISPLAY_NAMES[currentPlan]
    const nextPlanLabel = info.nextPlan ? PLAN_DISPLAY_NAMES[info.nextPlan] : null
    const nextPrice = info.nextPlan ? PLAN_PRICES[info.nextPlan] : null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md p-8 animate-in zoom-in-95 duration-200">
                {/* Close */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-all"
                >
                    <X className="w-4 h-4" />
                </button>

                {/* Icon */}
                <div className="flex justify-center mb-6">
                    <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/20 dark:to-orange-900/20 flex items-center justify-center`}>
                        <Icon className={`w-8 h-8 ${info.color}`} />
                    </div>
                </div>

                {/* Title */}
                <h2 className="text-xl font-black text-center text-foreground mb-2">
                    {t('plans.limit_reached_title')}
                </h2>

                {/* Message */}
                <p className="text-sm text-center text-muted-foreground mb-8">
                    {t('plans.limit_reached_message')
                        .replace('{limit}', String(currentLimit))
                        .replace('{type}', limitLabel)
                        .replace('{plan}', planLabel)}
                </p>

                {/* Upgrade Info */}
                {nextPlanLabel && nextPrice && (
                    <div className="bg-gradient-to-br from-primary/5 to-primary/10 border border-primary/20 rounded-2xl p-5 mb-6">
                        <p className="text-xs font-black text-primary uppercase tracking-widest mb-1">
                            {t('plans.upgrade_to')} {nextPlanLabel}
                        </p>
                        <p className="text-2xl font-black text-foreground">
                            {nextPrice}€<span className="text-sm font-medium text-muted-foreground">/mes</span>
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                            {t('plans.more_capacity')
                                .replace('{limit}', String(info.nextLimit))
                                .replace('{type}', limitLabel)}
                        </p>
                    </div>
                )}

                {/* Actions */}
                <div className="flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-3 border border-border rounded-xl text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
                    >
                        {t('plans.close')}
                    </button>
                    {nextPlanLabel && (
                        <button
                            onClick={() => {
                                onClose()
                                // TODO: link to billing/upgrade page
                                // router.push('/settings/billing')
                            }}
                            className="flex-1 px-4 py-3 bg-primary text-white rounded-xl text-sm font-black hover:bg-primary/90 transition-all shadow-lg shadow-primary/25"
                        >
                            {t('plans.upgrade_cta')}
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
