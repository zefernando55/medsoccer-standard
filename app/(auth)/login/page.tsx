'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Trophy, Mail, Lock, Loader2, User, Activity, Shield, Fingerprint } from 'lucide-react'
import { useTrustedDevice } from '@/hooks/useTrustedDevice'
import { useWebAuthn } from '@/hooks/useWebAuthn'

export default function LoginPage() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const [rememberDevice, setRememberDevice] = useState(false)
    const [showBiometric, setShowBiometric] = useState(false)
    const router = useRouter()
    const supabase = createClient()
    const { isDeviceTrusted, trustDevice, checkIfDeviceTrusted, loading: deviceLoading } = useTrustedDevice()
    const { authenticate: webAuthnLogin, isAvailable: webAuthnAvailable, hasCredentials: webAuthnHasCredentials, loading: webAuthnLoading } = useWebAuthn()

    useEffect(() => {
        // Show biometric button if:
        // 1. WebAuthn is available AND
        // 2. Either we know the user has credentials, OR the device supports conditional mediation (passkeys)
        const checkBiometricAvailability = async () => {
            if (!window.PublicKeyCredential) return

            // Check localStorage flag first (fastest)
            if (localStorage.getItem('medsoccer_has_passkey') === 'true') {
                setShowBiometric(true)
                return
            }

            // Check if device supports conditional mediation (platform authenticator)
            try {
                const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
                if (available) {
                    setShowBiometric(true)
                }
            } catch (e) {
                // Ignore errors
            }
        }
        checkBiometricAvailability()
    }, [])

    const handleWebAuthnLogin = async () => {
        setError(null)
        setLoading(true)

        try {
            const result = await webAuthnLogin()
            if (result && result.success) {
                console.log('✅ Login con WebAuthn exitoso')
                // WebAuthn logins satisfy the 2FA requirement
                document.cookie = `2fa_verified=true; path=/; max-age=3600; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`
                // Save flag for future visits
                localStorage.setItem('medsoccer_has_passkey', 'true')
                router.push('/')
                router.refresh()
            }
        } catch (err: any) {
            console.error('❌ Error en login WebAuthn:', err)
            // Friendly message if no credentials found or domain mismatch
            const isDomainError = err.name === 'NotAllowedError' || err.name === 'SecurityError'
            const isNotFoundError = err.message?.includes('No credentials') || err.message?.includes('404') || err.message?.includes('not found')

            if (isDomainError || isNotFoundError) {
                setError('No se encontró ninguna Passkey válida para este dominio. Si has cambiado de dirección (ej: de Local a Vercel), inicia sesión con contraseña una vez y registra una nueva Passkey en Ajustes > Seguridad.')
            } else {
                setError(err.message || 'Error en la autenticación biométrica')
            }
        } finally {
            setLoading(false)
        }
    }

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)
        setLoading(true)

        try {
            const { data: { user }, error } = await supabase.auth.signInWithPassword({
                email,
                password,
            })

            if (error) throw error

            if (user) {
                // Check if user has 2FA enabled (custom or native)
                const { data: twoFactorData } = await supabase
                    .from('user_2fa')
                    .select('enabled')
                    .eq('user_id', user.id)
                    .single()

                const { data: webAuthnCredentials } = await supabase
                    .from('webauthn_credentials')
                    .select('id')
                    .eq('user_id', user.id)
                    .limit(1)

                const { data: nativeFactors } = await supabase.auth.mfa.listFactors()
                const hasNativeMFA = nativeFactors?.all?.some(f => f.status === 'verified')

                const hasAnyMFA = twoFactorData?.enabled || (webAuthnCredentials && webAuthnCredentials.length > 0) || hasNativeMFA
                console.log('🔍 Estado MFA en Login:', { custom2FA: twoFactorData?.enabled, customWebAuthn: !!webAuthnCredentials?.length, nativeMFA: hasNativeMFA })

                if (hasAnyMFA) {
                    // Check if device is trusted (async check)
                    console.log('🔍 Verificando si el dispositivo es confiable...')
                    const isTrusted = await checkIfDeviceTrusted()
                    console.log('🔍 Resultado de verificación:', isTrusted)

                    // Check for verification cookie
                    const isVerified = /2fa_verified=true/.test(document.cookie)

                    if (isTrusted || isVerified) {
                        // Skip 2FA for trusted device or if already verified in session
                        console.log('✅ Dispositivo confiable o 2FA ya verificado, saltando 2FA')
                        router.push('/')
                        router.refresh()
                        return
                    }

                    console.log('⚠️ Dispositivo no confiable y 2FA no verificado, requiere 2FA')

                    // Store remember device preference for after 2FA
                    if (rememberDevice) {
                        console.log('💾 Guardando preferencia para recordar dispositivo después de 2FA')
                        sessionStorage.setItem('remember_device_after_2fa', 'true')
                        sessionStorage.setItem('user_id_for_trust', user.id)
                    }

                    router.push('/verify-2fa')
                    return
                }

                // No 2FA enabled, trust device if requested
                if (rememberDevice) {
                    await trustDevice(user.id)
                }
            }

            router.push('/')
            router.refresh()
        } catch (err: any) {
            setError(err.message || 'Error al iniciar sesión')
            setLoading(false) // Only stop loading on error, otherwise keep loading while redirecting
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

                        {/* Remember Device Checkbox */}
                        <div className="flex items-center gap-3 px-1">
                            <input
                                id="remember-device"
                                type="checkbox"
                                checked={rememberDevice}
                                onChange={(e) => setRememberDevice(e.target.checked)}
                                className="w-4 h-4 rounded border-white/20 bg-white/5 text-blue-600 focus:ring-2 focus:ring-blue-500/50 focus:ring-offset-0 cursor-pointer"
                            />
                            <label
                                htmlFor="remember-device"
                                className="text-sm text-blue-100/80 cursor-pointer select-none flex items-center gap-2"
                            >
                                <Shield className="w-4 h-4 text-blue-300" />
                                Recordar este dispositivo (30 días)
                            </label>
                        </div>

                        <div className="flex justify-end px-1">
                            <Link
                                href="/forgot-password"
                                className="text-xs font-bold text-blue-200/40 hover:text-blue-300 transition-colors"
                            >
                                ¿Olvidaste tu contraseña?
                            </Link>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-blue-900/40 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
                        >
                            {loading && !webAuthnLoading ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    Iniciando...
                                </>
                            ) : (
                                'Iniciar Sesión'
                            )}
                        </button>

                        {/* WebAuthn Login Button - shown if device supports biometrics */}
                        {showBiometric && (
                            <button
                                type="button"
                                onClick={handleWebAuthnLogin}
                                disabled={loading}
                                className="w-full bg-white/10 hover:bg-white/20 text-white font-bold py-4 rounded-2xl border border-white/20 transition-all flex items-center justify-center gap-3 disabled:opacity-50 mt-2 animate-in fade-in duration-500"
                            >
                                {webAuthnLoading ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Fingerprint className="w-5 h-5 text-blue-400" />
                                )}
                                USAR BIOMETRÍA
                            </button>
                        )}

                        <div className="text-center mt-6">
                            <p className="text-blue-200/60 text-sm">
                                ¿No tienes cuenta?{' '}
                                <Link
                                    href="/register"
                                    className="text-white font-bold hover:text-blue-300 transition-colors"
                                >
                                    Regístrate gratis
                                </Link>
                            </p>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    )
}
