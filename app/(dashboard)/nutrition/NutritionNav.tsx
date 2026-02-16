'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useI18n } from '@/lib/i18n/I18nContext'
import { Pill, Droplet, Utensils, LayoutGrid, Calendar, Scale } from 'lucide-react'

export default function NutritionNav() {
    const pathname = usePathname()
    const { t } = useI18n()

    const navItems = [
        {
            href: '/nutrition',
            label: t('nutrition.summary'),
            icon: LayoutGrid,
            active: pathname === '/nutrition'
        },
        {
            href: '/nutrition/supplements',
            label: t('nutrition.supplements'),
            icon: Pill,
            active: pathname.startsWith('/nutrition/supplements')
        },
        {
            href: '/nutrition/hydration',
            label: t('nutrition.hydration'),
            icon: Droplet,
            active: pathname.startsWith('/nutrition/hydration')
        },
        {
            href: '/nutrition/menus',
            label: t('nutrition.menus'),
            icon: Utensils,
            active: pathname.startsWith('/nutrition/menus')
        },
        {
            href: '/nutrition/body-composition',
            label: 'Composición Corporal', // TODO: Add translation key 'nutrition.body_composition'
            icon: Scale,
            active: pathname.startsWith('/nutrition/body-composition')
        }
    ]

    return (
        <div className="flex border-b border-border overflow-x-auto no-scrollbar bg-card rounded-t-2xl">
            {navItems.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    className={`flex-1 min-w-[120px] py-4 text-sm font-medium flex items-center justify-center gap-2 transition-all relative
                        ${item.active ? 'text-primary bg-primary/5' : 'text-muted-foreground hover:bg-muted'}
                    `}
                >
                    <item.icon className={`w-4 h-4 ${item.active ? 'text-primary' : 'text-muted-foreground'}`} />
                    {item.label}
                    {item.active && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary" />}
                </Link>
            ))}
        </div>
    )
}
