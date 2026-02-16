'use client'

import NutritionNav from './NutritionNav'
import { useI18n } from '@/lib/i18n/I18nContext'

export default function NutritionLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const { t } = useI18n()

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <div className="flex flex-col gap-1">
                <h1 className="text-3xl font-bold text-text-primary tracking-tight">
                    {t('nutrition.title')}
                </h1>
                <p className="text-text-secondary">
                    {t('nutrition.subtitle')}
                </p>
            </div>

            <div className="bg-card rounded-2xl shadow-soft border border-border overflow-hidden min-h-[600px]">
                <NutritionNav />
                <div className="p-6">
                    {children}
                </div>
            </div>
        </div>
    )
}
