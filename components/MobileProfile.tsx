'use client'

import { useState } from 'react'
import {
    User,
    Settings,
    LogOut,
    Key,
    TrendingUp,
    Activity,
    Dumbbell,
    ChevronRight,
    Map
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

interface MobileProfileProps {
    player: any
    recentRpe: any[]
    recentGps: any[]
}

export default function MobileProfile({ player, recentRpe, recentGps }: MobileProfileProps) {
    const supabase = createClient()
    const router = useRouter()
    const [loading, setLoading] = useState(false)

    const handleLogout = async () => {
        setLoading(true)
        // Clear Supabase session
        await supabase.auth.signOut()

        // Clear our custom 2FA cookie
        document.cookie = '2fa_verified=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax'

        // Clear session storage
        sessionStorage.clear()

        router.push('/login')
        router.refresh()
    }

    // Process Stats
    const avgRpe = recentRpe.length > 0
        ? (recentRpe.reduce((acc, log) => acc + log.rpe_value, 0) / recentRpe.length).toFixed(1)
        : 'N/A'

    const totalDistance = recentGps.length > 0
        ? recentGps.reduce((acc, log) => acc + (log.total_distance || 0), 0).toLocaleString()
        : '0'

    const lastGps = recentGps[0] || null

    return (
        <div className="space-y-8 pb-12 animate-fade-in">
            {/* 1. Header & Identity */}
            <header className="px-6 py-8 bg-zinc-900 text-white rounded-b-[3rem] relative overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 p-20 bg-primary/50/10 rounded-full blur-3xl -mr-10 -mt-10"></div>

                <div className="flex items-center gap-6 relative">
                    <div className="w-20 h-20 rounded-[2rem] overflow-hidden border-2 border-white/20 shadow-xl">
                        {player.photo_url ? (
                            <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full bg-primary flex items-center justify-center text-white font-black text-3xl">
                                {player.name.charAt(0)}
                            </div>
                        )}
                    </div>
                    <div>
                        <h2 className="text-2xl font-black tracking-tight">{player.name.toUpperCase()}</h2>
                        <div className="flex items-center gap-2 mt-1">
                            <span className="px-2 py-0.5 bg-primary text-[10px] font-black rounded-lg uppercase tracking-wider">HUECO #{player.number || '10'}</span>
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-blue-400">Jugador Profesional</span>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-8">
                    <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Carga RPE (30d)</p>
                        <p className="text-xl font-black text-blue-400">{avgRpe}</p>
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Distancia Total</p>
                        <p className="text-xl font-black text-blue-400">{totalDistance}m</p>
                    </div>
                </div>
            </header>

            <main className="px-6 space-y-8">
                {/* 2. Stats & Metrics */}
                <section className="space-y-4">
                    <div className="flex justify-between items-end px-2">
                        <h3 className="font-black text-xs uppercase tracking-widest text-gray-400">Últimas Métricas GPS</h3>
                        <Map className="w-4 h-4 text-gray-300" />
                    </div>

                    {lastGps ? (
                        <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-[2.5rem] p-6 shadow-sm">
                            <div className="grid grid-cols-3 gap-4 text-center">
                                <div>
                                    <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">HSR</p>
                                    <p className="font-black text-lg text-gray-900 dark:text-white">{Number(lastGps.hsr_total) || Number(lastGps.hsr_distance) || 0}m</p>
                                </div>
                                <div className="border-x border-gray-100 dark:border-zinc-800">
                                    <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">V. Máx</p>
                                    <p className="font-black text-lg text-gray-900 dark:text-white">{Number(lastGps.max_speed || 0).toFixed(1)} km/h</p>
                                </div>
                                <div>
                                    <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Exc.</p>
                                    <p className="font-black text-lg text-gray-900 dark:text-white">{lastGps.eccentrics || 0}</p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="p-8 text-center bg-gray-50 dark:bg-zinc-900/50 rounded-[2.5rem] border border-dashed border-gray-200 dark:border-zinc-800 text-gray-400 font-bold text-sm">
                            No hay datos GPS recientes
                        </div>
                    )}
                </section>

                {/* 3. Account Settings */}
                <section className="space-y-4">
                    <div className="flex justify-between items-end px-2">
                        <h3 className="font-black text-xs uppercase tracking-widest text-gray-400">Panel de Control</h3>
                        <Settings className="w-4 h-4 text-gray-300" />
                    </div>

                    <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-[2.5rem] overflow-hidden shadow-sm">
                        <button className="w-full p-6 flex items-center justify-between group active:bg-gray-50 dark:active:bg-zinc-800 transition-colors border-b border-gray-50 dark:border-zinc-800">
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-primary/5 dark:bg-blue-900/20 text-primary rounded-2xl">
                                    <Key className="w-5 h-5" />
                                </div>
                                <span className="font-black text-sm text-gray-700 dark:text-zinc-200 uppercase tracking-widest">Cambiar Contraseña</span>
                            </div>
                            <ChevronRight className="w-5 h-5 opacity-20" />
                        </button>

                        <button
                            onClick={handleLogout}
                            disabled={loading}
                            className="w-full p-6 flex items-center justify-between group active:bg-red-50 dark:active:bg-red-900/10 transition-colors"
                        >
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 rounded-2xl">
                                    <LogOut className="w-5 h-5" />
                                </div>
                                <span className="font-black text-sm text-red-600 uppercase tracking-widest">Cerrar Sesión</span>
                            </div>
                        </button>
                    </div>
                </section>
            </main>

            <footer className="px-10 text-center opacity-30">
                <p className="text-[10px] font-black uppercase tracking-[0.3em]">MedSoccer Player App v1.0</p>
            </footer>
        </div>
    )
}
