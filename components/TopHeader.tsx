'use client'

import { createClient } from '@/lib/supabase/client'
import { useState, useEffect } from 'react'
import Image from 'next/image'
import LanguageSelector from '@/components/LanguageSelector'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

export default function TopHeader() {
    const { organization, loading } = useCurrentOrganization()
    const [mounted, setMounted] = useState(false)
    const [userProfile, setUserProfile] = useState<{ name: string, role: string } | null>(null)
    const supabase = createClient()

    useEffect(() => {
        setMounted(true)
        const fetchProfile = async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (user) {
                const { data } = await supabase
                    .from('profiles')
                    .select('full_name, role')
                    .eq('id', user.id)
                    .single()

                if (data) {
                    setUserProfile({
                        name: data.full_name || user.email?.split('@')[0] || 'Usuario',
                        role: data.role
                    })
                }
            }
        }
        fetchProfile()
    }, [])

    if (!mounted) return null

    const getRoleLabel = (role: string) => {
        const roles: Record<string, string> = {
            superadmin: 'Owner',
            admin: 'Director',
            fisio: 'Fisioterapeuta',
            medico: 'Médico',
            readaptador: 'Readaptador',
            nutricionista: 'Nutricionista',
            jugador: 'Jugador',
            entrenador: 'Entrenador'
        }
        return roles[role] || role
    }

    return (
        <header className="w-full h-16 md:h-24 px-4 md:px-8 flex items-center justify-between gap-3 md:gap-5 bg-transparent">
            <div>
                <LanguageSelector />
            </div>
            <div className="flex items-center gap-4 md:gap-6">

                {/* User Profile Section */}
                {userProfile && (
                    <div className="hidden md:flex flex-col items-end border-r border-slate-200 dark:border-slate-800 pr-6 mr-2">
                        <h2 className="text-lg font-bold text-gray-800 dark:text-gray-100 leading-none">
                            {userProfile.name}
                        </h2>
                        <span className="text-xs font-bold text-primary/80 uppercase tracking-widest mt-1">
                            {getRoleLabel(userProfile.role)}
                        </span>
                    </div>
                )}

                {/* Organization Section */}
                <div className="flex items-center gap-4">
                    <div className="flex flex-col items-end">
                        <h2 className="text-xl md:text-2xl font-black text-gray-900 dark:text-white leading-none tracking-tight">
                            {organization?.name || 'MedSoccer Pro'}
                        </h2>
                        <span className="text-[10px] md:text-xs font-bold text-primary uppercase tracking-[0.2em] mt-1">
                            Club Oficial
                        </span>
                    </div>

                    <div className="w-12 h-12 md:w-16 md:h-16 relative bg-white dark:bg-zinc-900 rounded-2xl p-2 border border-slate-100 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden shrink-0 group hover:scale-105 transition-transform duration-300">
                        {organization?.logo_url ? (
                            <Image
                                src={organization.logo_url}
                                alt={organization.name}
                                fill
                                className="object-contain p-1.5"
                            />
                        ) : (
                            <div className="w-full h-full p-2">
                                <img src="/logo.png" alt="MedSoccer Pro" className="w-full h-full object-contain" />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </header>
    )
}
