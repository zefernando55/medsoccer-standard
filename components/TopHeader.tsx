'use client'

import { createClient } from '@/lib/supabase/client'
import { useState, useEffect } from 'react'
import Image from 'next/image'
import LanguageSelector from '@/components/LanguageSelector'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

export default function TopHeader() {
    const { organization, loading } = useCurrentOrganization()
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    if (!mounted || loading) return null

    return (
        <header className="w-full h-16 md:h-24 px-4 md:px-8 flex items-center justify-between gap-3 md:gap-5 bg-transparent">
            <div>
                <LanguageSelector />
            </div>
            <div className="flex items-center gap-3 md:gap-5">
                <div className="flex flex-col items-end">
                    <h2 className="text-xl md:text-3xl font-bold text-foreground leading-none tracking-tight">
                        {organization?.name || 'MedSoccer Pro'}
                    </h2>
                    <span className="text-[10px] md:text-xs font-bold text-primary uppercase tracking-widest mt-1">
                        Club Oficial
                    </span>
                </div>

                <div className="relative w-10 h-10 md:w-16 md:h-16 rounded-xl md:rounded-2xl bg-card shadow-md border border-border flex items-center justify-center overflow-hidden shrink-0 transition-transform hover:scale-105">
                    {organization?.logo_url ? (
                        <Image
                            src={organization.logo_url}
                            alt="Club Logo"
                            fill
                            className="object-contain p-1 md:p-2"
                        />
                    ) : (
                        <div className="text-xl md:text-2xl font-black text-primary">
                            {organization?.name?.charAt(0).toUpperCase() || 'M'}
                        </div>
                    )}
                </div>
            </div>
        </header>
    )
}
