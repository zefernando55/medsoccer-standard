'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Lock, Loader2, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react'
import Image from 'next/image'

export default function SetupPasswordPage() {
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState(false)
    const [user, setUser] = useState<any>(null)
    const router = useRouter()
    const supabase = createClient()

    useEffect(() => {
        async function checkSession() {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                // If no session, they might have clicked an old link or the token expired
                setError('No se ha encontrado una sesión activa. Por favor, solicita una nueva invitación o contacta con soporte.')
            } else {
                setUser(user)
            }
        }
        checkSession()
    }, [supabase.auth])

    const handleSetupPassword = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        if (password.length < 8) {
            setError('La contraseña debe tener al menos 8 caracteres.')
            return
        }

        if (password !== confirmPassword) {
            setError('Las contraseñas no coinciden.')
            return
        }

        setLoading(true)

        try {
            const { error: updateError } = await supabase.auth.updateUser({
                password: password
            })

            if (updateError) throw updateError

            setSuccess(true)

            // Redirect after 3 seconds
            setTimeout(() => {
                router.push('/')
                router.refresh()
            }, 3000)

        } catch (err: any) {
            console.error('Error setting password:', err)
            setError(err.message || 'Error al configurar la contraseña')
            setLoading(false)
        }
    }

    if (success) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 via-blue-950 to-slate-900 p-4">
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10 pointer-events-none" />
                <div className="w-full max-w-md bg-white/10 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-10 shadow-2xl text-center space-y-6 animate-in zoom-in duration-300">
                    <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto border border-emerald-400/30">
                        <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                    </div>
                    <div className="space-y-2">
                        <h2 className="text-2xl font-bold text-white">¡Contraseña configurada!</h2>
                        <p className="text-blue-200/60">Tu cuenta ha sido activada correctamente. Redirigiendo al panel principal...</p>
                    </div>
                    <div className="pt-4">
                        <Loader2 className="w-8 h-8 animate-spin text-blue-400 mx-auto" />
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 via-blue-950 to-slate-900 p-4">
            <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10 pointer-events-none" />

            <div className="w-full max-w-lg relative animate-fade-in-up">
                <div className="flex flex-col items-center mb-10">
                    <img src="/logo.png" alt="MedSoccer Pro" className="h-28 w-auto object-contain drop-shadow-xl" />
                    <p className="text-blue-200/60 mt-4 font-black tracking-[0.2em] uppercase text-[10px]">Activación de Cuenta</p>
                </div>

                <div className="bg-white/10 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-8 md:p-10 shadow-2xl">
                    <div className="mb-8">
                        <h2 className="text-2xl font-bold text-white mb-2">Configura tu contraseña</h2>
                        <p className="text-blue-200/60">Estás a un paso de acceder a Medsoccer Pro. Por seguridad, elige una contraseña fuerte.</p>
                    </div>

                    {error ? (
                        <div className="bg-red-500/10 border border-red-500/20 text-red-200 p-6 rounded-2xl space-y-4">
                            <div className="flex items-center gap-3">
                                <AlertCircle className="w-6 h-6 text-red-400" />
                                <p className="font-bold">Ha ocurrido un problema</p>
                            </div>
                            <p className="text-sm opacity-80">{error}</p>
                            <button
                                onClick={() => router.push('/login')}
                                className="w-full bg-white/10 hover:bg-white/20 text-white py-3 rounded-xl transition-all text-sm font-bold"
                            >
                                Volver al inicio de sesión
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleSetupPassword} className="space-y-6">
                            <div className="space-y-3">
                                <label className="block text-sm font-bold text-blue-100/80 ml-1">Nueva Contraseña</label>
                                <div className="relative group">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-300 group-focus-within:text-blue-400 transition-colors">
                                        <Lock className="w-5 h-5" />
                                    </div>
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-blue-200/20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all font-medium"
                                        placeholder="Mínimo 8 caracteres"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label className="block text-sm font-bold text-blue-100/80 ml-1">Confirmar Contraseña</label>
                                <div className="relative group">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-300 group-focus-within:text-blue-400 transition-colors">
                                        <ShieldCheck className="w-5 h-5" />
                                    </div>
                                    <input
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-blue-200/20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all font-medium"
                                        placeholder="Repite tu contraseña"
                                        required
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-blue-900/40 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 mt-4"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Guardando...
                                    </>
                                ) : (
                                    'Activar Cuenta'
                                )}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    )
}
