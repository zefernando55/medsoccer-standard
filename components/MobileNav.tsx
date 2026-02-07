'use client'

import { Home, Calendar, User } from 'lucide-react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'

interface MobileNavProps {
    activeTab?: 'hoy' | 'calendario' | 'perfil'
    onTabChange?: (tab: 'hoy' | 'calendario' | 'perfil') => void
}

export default function MobileNav({ activeTab = 'hoy', onTabChange }: MobileNavProps) {
    const tabs = [
        { id: 'hoy', label: 'Hoy', icon: Home },
        { id: 'calendario', label: 'Calendario', icon: Calendar },
        { id: 'perfil', label: 'Mi Perfil', icon: User },
    ]

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-t border-gray-100 dark:border-zinc-800 px-6 py-3 pb-8">
            <div className="flex justify-between items-center max-w-md mx-auto">
                {tabs.map((tab) => {
                    const Icon = tab.icon
                    const isActive = activeTab === tab.id

                    return (
                        <button
                            key={tab.id}
                            onClick={() => onTabChange?.(tab.id as any)}
                            className={`flex flex-col items-center gap-1 transition-all duration-300 ${isActive
                                ? 'text-primary scale-110'
                                : 'text-muted-foreground hover:text-foreground'
                                }`}
                        >
                            <div className={`p-2 rounded-2xl transition-all ${isActive ? 'bg-primary/5 dark:bg-blue-900/20' : ''
                                }`}>
                                <Icon className={`w-6 h-6 ${isActive ? 'stroke-[2.5px]' : 'stroke-[2px]'}`} />
                            </div>
                            <span className={`text-[10px] font-bold uppercase tracking-widest ${isActive ? 'opacity-100' : 'opacity-60'
                                }`}>
                                {tab.label}
                            </span>
                        </button>
                    )
                })}
            </div>
        </div>
    )
}
