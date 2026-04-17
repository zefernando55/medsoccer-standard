'use client'

import Sidebar from '@/components/Sidebar'
import TopHeader from '@/components/TopHeader'
import SecurityEnforcer from '@/components/SecurityEnforcer'
import { useState } from 'react'
import { Menu, Loader2 } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'

export default function DashboardClientLayout({
    children,
    isVerified,
}: {
    children: React.ReactNode
    isVerified?: boolean
}) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)
    const { isLoading } = useI18n()

    if (isLoading) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-white dark:bg-black">
                <Loader2 className="w-10 h-10 text-primary animate-spin" />
            </div>
        )
    }

    return (
        <SecurityEnforcer isVerified={isVerified}>
            <div className="flex min-h-screen bg-white dark:bg-black">
                {/* Mobile Sidebar Overlay */}
                {isSidebarOpen && (
                    <div
                        className="fixed inset-0 bg-black/50 z-40 md:hidden animate-fade-in backdrop-blur-sm"
                        onClick={() => setIsSidebarOpen(false)}
                    />
                )}

                {/* Sidebar Container */}
                <div className={`
                    fixed inset-y-0 left-0 z-50 transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0
                    ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
                    w-64 flex-shrink-0
                `}>
                    <Sidebar onItemClick={() => setIsSidebarOpen(false)} />
                </div>

                <main className="flex-1 w-full bg-white dark:bg-black min-h-screen transition-colors duration-300 overflow-x-hidden">
                    <div className="flex items-center">
                        {/* Mobile Menu Trigger */}
                        <button
                            onClick={() => setIsSidebarOpen(true)}
                            className="p-4 md:hidden text-muted-foreground hover:text-primary transition-colors"
                        >
                            <Menu className="w-6 h-6" />
                        </button>
                        <div className="flex-1">
                            <TopHeader />
                        </div>
                    </div>

                    <div className="max-w-7xl mx-auto p-4 md:p-8">
                        {children}
                    </div>
                </main>
            </div>
        </SecurityEnforcer>
    )
}
