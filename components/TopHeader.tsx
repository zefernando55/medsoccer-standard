'use client'

import { createClient } from '@/lib/supabase/client'
import { useState, useEffect } from 'react'
import Image from 'next/image'
import LanguageSelector from '@/components/LanguageSelector'

export default function TopHeader() {
    const supabase = createClient()
    const [clubSettings, setClubSettings] = useState<{ name: string, logo: string | null }>({
        name: 'MedSoccer',
        logo: null
    })
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
        fetchClubSettings()
    }, [])

    const fetchClubSettings = async () => {
        const { data } = await supabase
            .from('club_settings')
            .select('*')
            .limit(1)
            .maybeSingle()

        if (data) {
            setClubSettings({
                name: data.club_name,
                logo: data.club_logo_url
            })
        }
    }

    if (!mounted) return null

    return (
        <header className="w-full h-16 md:h-24 px-4 md:px-8 flex items-center justify-between gap-3 md:gap-5 bg-transparent">
            <div>
                <LanguageSelector />
            </div>
            <div className="flex items-center gap-3 md:gap-5">
                <div className="flex flex-col items-end">
                    <h2 className="text-xl md:text-3xl font-bold text-foreground leading-none tracking-tight">
                        {clubSettings.name}
                    </h2>
                    <span className="text-[10px] md:text-xs font-bold text-primary uppercase tracking-widest mt-1">
                        Club Oficial
                    </span>
                </div>

                <div className="relative w-10 h-10 md:w-16 md:h-16 rounded-xl md:rounded-2xl bg-card shadow-md border border-border flex items-center justify-center overflow-hidden shrink-0 transition-transform hover:scale-105">
                    {clubSettings.logo ? (
                        <Image
                            src={clubSettings.logo}
                            alt="Club Logo"
                            fill
                            className="object-contain p-1 md:p-2"
                        />
                    ) : (
                        <span className="text-xl md:text-3xl">⚽</span>
                    )}
                </div>
            </div>
        </header>
    )
}
