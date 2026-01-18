'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Trophy, Mail, Lock, Loader2, User, Activity } from 'lucide-react'

export default function LoginPage() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const router = useRouter()
    const supabase = createClient()

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)
        setLoading(true)

        try {
            const { error } = await supabase.auth.signInWithPassword({
                email,
                password,
            })

            if (error) throw error

            router.push('/')
            router.refresh()
        } catch (err: any) {
            setError(err.message || 'Error al iniciar sesión')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 via-blue-950 to-slate-900 p-4">
            {/* Background Pattern */}
            <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10 pointer-events-none" />

            <div className="w-full max-w-lg relative animate-fade-in-up">
                {/* Logo Section */}
                <div className="flex flex-col items-center mb-10">
                    <img src="/logo.png" alt="MedSoccer Pro" className="h-28 md:h-36 w-auto object-contain drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)]" />
                    <p className="text-blue-200/60 mt-4 font-black tracking-[0.2em] uppercase text-[10px]">Gestión Integral de Salud Deportiva</p>
                </div>

                {/* Login Card */}
                <div className="bg-white/10 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-8 md:p-10 shadow-2xl">
                    <div className="mb-8">
                        <h2 className="text-2xl font-bold text-white mb-2">Bienvenido de nuevo</h2>
                        <p className="text-blue-200/60">Introduce tus credenciales para acceder.</p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-6">
                        {error && (
                            <div className="bg-red-500/10 border border-red-500/20 text-red-200 px-4 py-3 rounded-2xl text-sm flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                                {error}
                            </div>
                        )}

                        <div className="space-y-3">
                            <label htmlFor="email" className="block text-sm font-bold text-blue-100/80 ml-1">
                                Correo electrónico
                            </label>
                            <div className="relative group">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-300 group-focus-within:text-blue-400 transition-colors">
                                    <Mail className="w-5 h-5" />
                                </div>
                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-blue-200/20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all font-medium"
                                    placeholder="tu@email.com"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-3">
                            <label htmlFor="password" className="block text-sm font-bold text-blue-100/80 ml-1">
                                Contraseña
                            </label>
                            <div className="relative group">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-300 group-focus-within:text-blue-400 transition-colors">
                                    <Lock className="w-5 h-5" />
                                </div>
                                <input
                                    id="password"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-blue-200/20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all font-medium"
                                    placeholder="••••••••"
                                    required
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-blue-900/40 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-4"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    Iniciando...
                                </>
                            ) : (
                                'Iniciar Sesión'
                            )}
                        </button>
                    </form>

                    {/* Test Accounts Hint */}
                    <div className="mt-8 pt-6 border-t border-white/5">
                        <p className="text-center text-xs font-medium text-blue-200/40 mb-4 px-4">
                            CUENTAS DE PRUEBA
                        </p>
                        <div className="grid grid-cols-1 gap-2 text-xs text-blue-200/60 bg-black/20 p-4 rounded-xl">
                            <div className="flex justify-between items-center p-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer group" onClick={() => { setEmail('admin@club.com'); setPassword('Admin123!') }}>
                                <span className="flex items-center gap-2"><User className="w-3 h-3 text-blue-400" /> Admin</span>
                                <span className="font-mono text-blue-200/40 group-hover:text-blue-200 transition-colors">admin@club.com</span>
                            </div>
                            <div className="flex justify-between items-center p-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer group" onClick={() => { setEmail('medico@club.com'); setPassword('Medico123!') }}>
                                <span className="flex items-center gap-2"><Activity className="w-3 h-3 text-emerald-400" /> Médico</span>
                                <span className="font-mono text-blue-200/40 group-hover:text-blue-200 transition-colors">medico@club.com</span>
                            </div>
                            <div className="flex justify-between items-center p-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer group" onClick={() => { setEmail('jugador@club.com'); setPassword('Jugador123!') }}>
                                <span className="flex items-center gap-2"><User className="w-3 h-3 text-purple-400" /> Jugador</span>
                                <span className="font-mono text-blue-200/40 group-hover:text-blue-200 transition-colors">jugador@club.com</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
