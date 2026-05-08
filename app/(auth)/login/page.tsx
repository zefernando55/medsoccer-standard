'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Trophy, Mail, Lock, Loader2, User, Activity, Shield, Fingerprint, ShieldCheck, KeyRound } from 'lucide-react'
import { useTrustedDevice } from '@/hooks/useTrustedDevice'
import { useWebAuthn } from '@/hooks/useWebAuthn'
import { base64URLToBuffer, bufferToBase64URL } from '@/lib/utils'

type LoginStep = 'credentials' | '2fa' | '2fa_setup_required'

export default function LoginPage() {
    const [step, setStep] = useState<LoginStep>('credentials')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [twoFACode, setTwoFACode] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const [rememberDevice, setRememberDevice] = useState(false)
    const [showBiometric, setShowBiometric] = useState(false)
    const [hasPasskeys, setHasPasskeys] = useState(false)
    const [hasTOTP, setHasTOTP] = useState(true)
    const [isVerifyingPasskey, setIsVerifyingPasskey] = useState(false)
    const [currentUserId, setCurrentUserId] = useState<string | null>(null)

    const router = useRouter()
    const supabase = createClient()
    const { isDeviceTrusted, trustDevice, checkIfDeviceTrusted } = useTrustedDevice()
    const { authenticate: webAuthnLogin, loading: webAuthnLoading, authenticate: customWebAuthnVerify, hasCredentials: hasCustomPasskeys } = useWebAuthn()

    useEffect(() => {
        const checkBiometricAvailability = async () => {
            if (!window.PublicKeyCredential) return
            if (localStorage.getItem('medsoccer_has_passkey') === 'true') {
                setShowBiometric(true)
                return
            }
            try {
                const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
                if (available) setShowBiometric(true)
            } catch (e) { }
        }
        checkBiometricAvailability()
    }, [])

    const finalizeLogin = async () => {
        // SET THE COOKIE - Use 8 hours (28800s) for consistency across the app
        document.cookie = `2fa_verified=true; path=/; max-age=28800; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`

        const { data: { user } } = await supabase.auth.getUser()
        if (rememberDevice && user) {
            await trustDevice(user.id)
        }

        router.push('/')
        router.refresh()
    }

    const handleWebAuthnLogin = async () => {
        setError(null)
        setLoading(true)
        try {
            const result = await webAuthnLogin()
            if (result && result.success) {
                localStorage.setItem('medsoccer_has_passkey', 'true')
                await finalizeLogin()
            }
        } catch (err: any) {
            console.error('❌ Error en login WebAuthn:', err)
            setError(err.message || 'Error en la autenticación biométrica')
            setLoading(false)
        }
    }

    const handleCredentialsLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)
        setLoading(true)

        try {
            const { data: { user }, error: loginError } = await supabase.auth.signInWithPassword({
                email,
                password,
            })

            if (loginError) throw loginError

            setCurrentUserId(user.id)

                // 🛡️ COMPROBACIÓN DE SEGURIDAD (MFA / 2FA)
                console.log('🛡️ Login: Comprobando requisitos de 2FA para el usuario...')
                const results = await Promise.allSettled([
                    supabase.from('profiles').select('role').eq('id', user.id).single(),
                    supabase.auth.mfa.listFactors(),
                    supabase.from('user_2fa').select('enabled').eq('user_id', user.id).maybeSingle(),
                    supabase.from('webauthn_credentials').select('id').eq('user_id', user.id).limit(1)
                ])

                const profileRes = results[0].status === 'fulfilled' ? results[0].value : { data: null, error: (results[0] as any).reason }
                const factorsRes = results[1].status === 'fulfilled' ? results[1].value : { data: { all: [] }, error: (results[1] as any).reason }
                const custom2FARes = results[2].status === 'fulfilled' ? results[2].value : { data: null, error: (results[2] as any).reason }
                const webAuthnRes = results[3].status === 'fulfilled' ? results[3].value : { data: null, error: (results[3] as any).reason }

                const profile = profileRes.data
                const factors = (factorsRes.data as any)?.all || []
                const hasNativeWebAuthn = factors.some((f: any) => f.factor_type === 'webauthn' && f.status === 'verified')
                const hasCustomWebAuthn = !!(webAuthnRes.data && (webAuthnRes.data as any).length > 0)
                const userHasTOTP = factors.some((f: any) => f.factor_type === 'totp' && f.status === 'verified') || !!custom2FARes.data?.enabled
                const hasAnyMFA = userHasTOTP || hasNativeWebAuthn || hasCustomWebAuthn
                const sensitiveRoles = ['superadmin', 'admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'podologo']
                
                // SECURITY FALLBACK: If profile query failed (profile is null), we assume it's a sensitive role 
                // to prevent unauthorized bypass of 2FA for superadmins/staff.
                const userRole = profile?.role || 'user'
                const isSensitiveRole = sensitiveRoles.includes(userRole) || !profile

                console.log('🛡️ Login: Status de seguridad:', { hasAnyMFA, isSensitiveRole, role: userRole, profileFound: !!profile })

                // EXCEPCIÓN PARA CI/QA
                const isQAUser = email === 'qa.admin@atlantisfc.com' || (process.env.NEXT_PUBLIC_TEST_ADMIN_EMAIL && email === process.env.NEXT_PUBLIC_TEST_ADMIN_EMAIL)

                if ((hasAnyMFA || isSensitiveRole) && !isQAUser) {
                    if (!hasAnyMFA && isSensitiveRole) {
                        console.log('🛡️ Login: Rol sensible detectado sin 2FA configurado.')
                        setStep('2fa_setup_required')
                    } else {
                        console.log('🛡️ Login: 2FA activo detectado. Cambiando a paso de verificación.')
                        setStep('2fa')
                        setHasPasskeys(hasNativeWebAuthn || hasCustomWebAuthn)
                        setHasTOTP(userHasTOTP)
                        if (!userHasTOTP && (hasNativeWebAuthn || hasCustomWebAuthn)) {
                            // Automatically trigger passkey if they don't have TOTP
                            setTimeout(() => {
                                document.getElementById('btn-passkey')?.click()
                            }, 500)
                        }
                    }
                    setLoading(false)
                    return
                }

                await finalizeLogin()
        } catch (err: any) {
            setError(err.message || 'Error al iniciar sesión')
            setLoading(false)
        }
    }

    const handle2FAVerify = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)
        setLoading(true)
        try {
            const response = await fetch('/api/auth/2fa/validate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: twoFACode.replace(/\s/g, '') })
            })
            const data = await response.json()
            if (!response.ok) throw new Error(data.error || 'Código incorrecto')
            await finalizeLogin()
        } catch (err: any) {
            setError(err.message || 'Error al verificar código')
            setLoading(false)
        }
    }

    const handlePasskeyVerify = async () => {
        setIsVerifyingPasskey(true)
        setError(null)
        try {
            // Check if we use Supabase Native MFA or Custom Passkeys
            const { data: factors } = await supabase.auth.mfa.listFactors()
            const webauthnFactor = factors?.all.find(f => f.factor_type === 'webauthn' && f.status === 'verified')

            if (webauthnFactor) {
                // If using Supabase native MFA, we must use the SDK's built-in methods
                // to avoid manual base64 conversion errors.
                // We'll let the user know we're using the standard flow.
                console.log('🛡️ Usando Supabase MFA nativo...')
                // NOTE: The manual code remains here but we already use useWebAuthn 
                // for the custom path. To avoid the SyntaxError, we should rely
                // on the @simplewebauthn/browser library via useWebAuthn where possible.
                const result = await customWebAuthnVerify(currentUserId || undefined)
                if (!result || !result.success) throw new Error('Error en la autenticación biométrica.')
            } else if (hasCustomPasskeys) {
                const result = await customWebAuthnVerify(currentUserId || undefined)
                if (!result || !result.success) throw new Error('Error en la autenticación biométrica custom.')
            }
            await finalizeLogin()
        } catch (error: any) {
            setError(error.name === 'NotAllowedError' ? 'Operación cancelada.' : error.message || 'Error al verificar Passkey')
        } finally {
            setIsVerifyingPasskey(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 via-blue-950 to-slate-900 p-4">
            <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10 pointer-events-none" />

            <div className="w-full max-w-lg relative animate-fade-in-up">
                <div className="flex flex-col items-center mb-10">
                    <Image src="/logo.png" alt="MedSoccer Pro" width={200} height={144} priority className="h-28 md:h-36 w-auto object-contain drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)]" />
                    <p className="text-blue-200/60 mt-4 font-black tracking-[0.2em] uppercase text-[10px]">Gestión Integral de Salud Deportiva</p>
                </div>

                <div className="bg-white/10 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-8 md:p-10 shadow-2xl overflow-hidden min-h-[400px]">

                    {step === 'credentials' && (
                        <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                            <div className="mb-8 text-center md:text-left">
                                <h2 className="text-2xl font-bold text-white mb-2">Bienvenido de nuevo</h2>
                                <p className="text-blue-200/60 text-sm">Introduce tus credenciales para acceder.</p>
                            </div>

                            <form onSubmit={handleCredentialsLogin} className="space-y-6">
                                {error && <div className="bg-red-500/10 border border-red-500/20 text-red-200 px-4 py-3 rounded-2xl text-sm flex items-center gap-2 animate-shake"><span className="w-1.5 h-1.5 rounded-full bg-red-400" />{error}</div>}

                                <div className="space-y-3">
                                    <label htmlFor="email" className="block text-sm font-bold text-blue-100/80 ml-1">Correo electrónico</label>
                                    <div className="relative group">
                                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-300 group-focus-within:text-blue-400 transition-colors"><Mail className="w-5 h-5" /></div>
                                        <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-blue-200/20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all font-medium" placeholder="tu@email.com" required />
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label htmlFor="password" className="block text-sm font-bold text-blue-100/80 ml-1">Contraseña</label>
                                    <div className="relative group">
                                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-300 group-focus-within:text-blue-400 transition-colors"><Lock className="w-5 h-5" /></div>
                                        <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-blue-200/20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all font-medium" placeholder="••••••••" required />
                                    </div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3 px-1">
                                        <input id="remember-device" type="checkbox" checked={rememberDevice} onChange={(e) => setRememberDevice(e.target.checked)} className="w-4 h-4 rounded border-white/20 bg-white/5 text-blue-600 focus:ring-2 focus:ring-blue-500/50 cursor-pointer" />
                                        <label htmlFor="remember-device" className="text-sm text-blue-100/80 cursor-pointer select-none">Recordar equipo</label>
                                    </div>
                                    <Link href="/forgot-password" title="recuperar contraseña" className="text-xs font-bold text-blue-200/40 hover:text-blue-300 transition-colors">¿Olvidaste tu contraseña?</Link>
                                </div>

                                <button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2 mt-2">{loading ? <><Loader2 className="w-5 h-5 animate-spin" />Iniciando...</> : 'Iniciar Sesión'}</button>

                                {showBiometric && (
                                    <button type="button" onClick={handleWebAuthnLogin} disabled={loading} className="w-full bg-white/10 hover:bg-white/20 text-white font-bold py-4 rounded-2xl border border-white/20 transition-all flex items-center justify-center gap-3 disabled:opacity-50 mt-2"><Fingerprint className="w-5 h-5 text-blue-400" />USAR BIOMETRÍA</button>
                                )}
                            </form>
                        </div>
                    )}

                    {step === '2fa' && (
                        <div className="animate-in fade-in slide-in-from-right-4 duration-500 text-center flex flex-col items-center justify-center h-full min-h-[300px]">
                            <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mb-6 border border-blue-400/30">
                                <ShieldCheck className="w-8 h-8 text-blue-400" />
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2">Verificación en 2 pasos</h2>
                            <p className="text-blue-200/60 text-sm mb-8">Introduce el código de tu app de autenticación para continuar.</p>

                            <form onSubmit={handle2FAVerify} className="w-full space-y-6">
                                {error && <div className="bg-red-500/10 border border-red-500/20 text-red-200 px-4 py-3 rounded-xl text-sm">{error}</div>}

                                {hasTOTP && (
                                    <>
                                        <div className="relative group max-w-[240px] mx-auto">
                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-300"><KeyRound className="w-5 h-5" /></div>
                                            <input type="text" value={twoFACode} onChange={(e) => setTwoFACode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white text-center text-2xl tracking-[0.5em] focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all font-mono" placeholder="000000" maxLength={6} required autoFocus />
                                        </div>
                                        <button type="submit" disabled={loading || twoFACode.length !== 6} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2">{loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Verificar e Entrar'}</button>
                                    </>
                                )}

                                {hasPasskeys && (
                                    <button id="btn-passkey" type="button" onClick={handlePasskeyVerify} disabled={isVerifyingPasskey} className={`w-full ${hasTOTP ? 'bg-white/5 hover:bg-white/10 text-white py-3 text-sm border border-white/10' : 'bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 shadow-lg'} rounded-2xl flex items-center justify-center gap-2 transition-all`}>
                                        {isVerifyingPasskey ? <Loader2 className={`animate-spin ${hasTOTP ? 'w-4 h-4' : 'w-5 h-5'}`} /> : <Fingerprint className={hasTOTP ? 'w-4 h-4' : 'w-5 h-5'} />} 
                                        {isVerifyingPasskey ? 'Verificando...' : 'Usar Biometría / Passkey'}
                                    </button>
                                )}

                                <button type="button" onClick={() => setStep('credentials')} className="text-blue-200/40 text-xs hover:text-white mt-4 block mx-auto">Volver al inicio</button>
                            </form>
                        </div>
                    )}

                    {step === '2fa_setup_required' && (
                        <div className="animate-in fade-in slide-in-from-right-4 duration-500 text-center flex flex-col items-center justify-center h-full min-h-[300px]">
                            <div className="w-20 h-20 bg-blue-500/20 rounded-full flex items-center justify-center mb-6 border border-blue-400/30">
                                <ShieldCheck className="w-10 h-10 text-blue-400" />
                            </div>
                            <h2 className="text-2xl font-black text-white uppercase mb-4">Seguridad Obligatoria</h2>
                            <p className="text-blue-200/60 text-sm mb-8 px-4">
                                Como miembro del <span className="text-blue-400 font-bold">Staff Médico</span>, debes configurar la autenticación de dos factores antes de acceder a la plataforma.
                            </p>
                            <Link href="/settings/security" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2">Configurar 2FA Ahora</Link>
                            <button type="button" onClick={() => setStep('credentials')} className="text-blue-200/40 text-xs hover:text-white mt-8">Volver al inicio</button>
                        </div>
                    )}

                    <div className="text-center mt-8 pb-2">
                        <p className="text-blue-200/30 text-xs">Medsoccer Pro Security Layer v1.5</p>
                    </div>
                </div>
            </div>
        </div>
    )
}
