'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Mail, Loader2, ShieldCheck, KeyRound, Fingerprint } from 'lucide-react'
import { base64URLToBuffer, bufferToBase64URL } from '@/lib/utils'
import { useTrustedDevice } from '@/hooks/useTrustedDevice'
import { useWebAuthn } from '@/hooks/useWebAuthn'

export default function Verify2FAPage() {
    const [code, setCode] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const [pageStatus, setPageStatus] = useState<'checking' | 'ready' | 'setup_required'>('checking')
    const [hasPasskeys, setHasPasskeys] = useState(false)
    const [hasTOTP, setHasTOTP] = useState(true)
    const [isVerifyingPasskey, setIsVerifyingPasskey] = useState(false)

    const router = useRouter()
    const supabase = createClient()
    const { trustDevice } = useTrustedDevice()
    const { authenticate: customWebAuthnVerify, hasCredentials: hasCustomPasskeys } = useWebAuthn()

    const onSuccess = async () => {
        // SET THE COOKIE - Use document.cookie for immediate client-side availability
        document.cookie = `2fa_verified=true; path=/; max-age=28800; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`

        const shouldRemember = sessionStorage.getItem('remember_device_after_2fa')
        const { data: { user } } = await supabase.auth.getUser()

        if (shouldRemember === 'true' && user) {
            await trustDevice(user.id)
            sessionStorage.removeItem('remember_device_after_2fa')
            sessionStorage.removeItem('user_id_for_trust')
        }

        const next = new URLSearchParams(window.location.search).get('next') || '/'
        // Use full page navigation (NOT router.push) to ensure the cookie is present 
        // in the next request's headers before the middleware/layout checks it.
        window.location.href = next
    }

    const handleGoToLogin = async () => {
        setLoading(true)
        try {
            await supabase.auth.signOut()
            document.cookie = "2fa_verified=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;"
            window.location.href = '/login'
        } catch (err) {
            router.push('/login')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        const initialize = async () => {
            try {
                console.log('🛡️ Verify2FA: Iniciando protocolo de seguridad...')
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) {
                    console.error('❌ Verify2FA: Sesión de usuario no encontrada')
                    router.push('/login')
                    return
                }

                // Fetch profile and factors in parallel with error handling
                console.log('🛡️ Verify2FA: Consultando perfil y factores...')
                const results = await Promise.allSettled([
                    supabase.from('profiles').select('role').eq('id', user.id).single(),
                    supabase.auth.mfa.listFactors(),
                    supabase.from('user_2fa').select('enabled').eq('user_id', user.id).maybeSingle(),
                    supabase.from('webauthn_credentials').select('id').eq('user_id', user.id).limit(1)
                ])

                const profileRes = results[0].status === 'fulfilled' ? results[0].value : { data: null, error: (results[0] as any).reason }
                const factorsRes = results[1].status === 'fulfilled' ? results[1].value : { data: { all: [] }, error: (results[1] as any).reason }
                const twoFARes = results[2].status === 'fulfilled' ? results[2].value : { data: null, error: (results[2] as any).reason }
                const webAuthnRes = results[3].status === 'fulfilled' ? results[3].value : { data: null, error: (results[3] as any).reason }

                const profile = profileRes.data
                const factors = factorsRes.data?.all || []
                const hasNativeWebAuthn = factors.some(f => f.factor_type === 'webauthn' && f.status === 'verified')
                const hasCustomWebAuthn = !!(webAuthnRes.data && webAuthnRes.data.length > 0)
                const userHasTOTP = factors.some(f => f.factor_type === 'totp' && f.status === 'verified') || !!twoFARes.data?.enabled
                const hasAnyMFA = userHasTOTP || hasNativeWebAuthn || hasCustomWebAuthn

                // Definimos roles sensibles (Staff)
                const sensitiveRoles = ['superadmin', 'admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'podologo']
                const isSensitiveRole = sensitiveRoles.includes(profile?.role || '')

                console.log('🛡️ Verify2FA: Status:', { hasAnyMFA, isSensitiveRole, role: profile?.role })

                if (!hasAnyMFA) {
                    if (isSensitiveRole) {
                        console.log('🛡️ Verify2FA: Usuario sensible sin 2FA. Redirigiendo a configuración.')
                        setPageStatus('setup_required')
                    } else {
                        console.log('🛡️ Verify2FA: Usuario no sensible sin 2FA. Saltando verificación.')
                        onSuccess()
                        return
                    }
                } else {
                    console.log('🛡️ Verify2FA: Factores encontrados. Listo para verificación.')
                    setPageStatus('ready')
                    setHasTOTP(userHasTOTP)
                    if (window.PublicKeyCredential && (hasNativeWebAuthn || hasCustomWebAuthn)) {
                        setHasPasskeys(true)
                        if (!userHasTOTP) {
                            setTimeout(() => {
                                document.getElementById('btn-passkey-verify')?.click()
                            }, 500)
                        }
                    }
                }
            } catch (err: any) {
                console.error('❌ Verify2FA: Error crítico en inicialización:', err)
                setError('Hubo un error al cargar tus ajustes de seguridad. Intenta recargar la página.')
                setPageStatus('ready') // Forzamos mostrar la interfaz para que no se quede el spinner
            }
        }
        initialize()
    }, [supabase, router])

    const handlePasskeyVerify = async () => {
        setIsVerifyingPasskey(true)
        setError(null)
        try {
            // 1. Try Native Supabase MFA First
            const { data: factors } = await supabase.auth.mfa.listFactors()
            const webauthnFactor = factors?.all.find(f => f.factor_type === 'webauthn' && f.status === 'verified')

            if (webauthnFactor) {
                const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
                    factorId: webauthnFactor.id
                })
                if (challengeError) throw challengeError

                const webauthnChallenge = (challengeData as any).webauthn
                const publicKey = webauthnChallenge.credential_options.publicKey

                if (typeof publicKey.challenge === 'string') publicKey.challenge = base64URLToBuffer(publicKey.challenge)
                if (publicKey.allowCredentials) {
                    publicKey.allowCredentials = publicKey.allowCredentials.map((c: any) => {
                        if (typeof c.id === 'string') c.id = base64URLToBuffer(c.id)
                        return c
                    })
                }

                const credential = await navigator.credentials.get({ publicKey })
                if (!credential) throw new Error('No se recibieron credenciales.')

                const verifyResponse = await supabase.auth.mfa.verify({
                    factorId: webauthnFactor.id,
                    challengeId: challengeData.id,
                    webauthn: {
                        rpId: webauthnChallenge.rpId || location.hostname,
                        credential_response: {
                            id: (credential as any).id,
                            rawId: bufferToBase64URL((credential as any).rawId),
                            type: (credential as any).type,
                            response: {
                                authenticatorData: bufferToBase64URL((credential as any).response.authenticatorData),
                                clientDataJSON: bufferToBase64URL((credential as any).response.clientDataJSON),
                                signature: bufferToBase64URL((credential as any).response.signature),
                                userHandle: (credential as any).response.userHandle ? bufferToBase64URL((credential as any).response.userHandle) : undefined
                            }
                        } as any,
                        type: 'request'
                    }
                })

                if (verifyResponse.error) throw verifyResponse.error
            } else if (hasCustomPasskeys) {
                // 2. Try Custom WebAuthn
                const result = await customWebAuthnVerify()
                if (!result || !result.success) throw new Error('Error en la autenticación biométrica custom.')
            } else {
                throw new Error('No se encontró ninguna Passkey verificada.')
            }

            onSuccess()

        } catch (error: any) {
            console.error('❌ Error en verificación Passkey:', error)
            setError(error.name === 'NotAllowedError' ? 'Acceso denegado.' : error.message || 'Error al verificar Passkey')
        } finally {
            setIsVerifyingPasskey(false)
        }
    }

    const handleVerify = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)
        setLoading(true)

        try {
            const response = await fetch('/api/auth/2fa/validate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: code.replace(/\s/g, '')
                })
            })

            const data = await response.json()
            if (!response.ok) throw new Error(data.error || 'Código incorrecto')

            onSuccess()

        } catch (err: any) {
            setError(err.message || 'Error al verificar código')
            setLoading(false)
        }
    }

    if (pageStatus === 'checking') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-blue-950">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-16 h-16 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                    <p className="text-blue-200/40 text-[10px] font-black uppercase tracking-[0.3em]">Protocolo de Seguridad</p>
                </div>
            </div>
        )
    }

    if (pageStatus === 'setup_required') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-blue-950 p-4">
                <div className="bg-white/10 backdrop-blur-xl border border-white/10 rounded-[2rem] p-8 max-w-md w-full text-center space-y-6">
                    <div className="w-20 h-20 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto border border-blue-400/30">
                        <ShieldCheck className="w-10 h-10 text-blue-400" />
                    </div>
                    <div className="space-y-2">
                        <h2 className="text-2xl font-black text-white uppercase tracking-tight">Seguridad Requerida</h2>
                        <p className="text-blue-200/60 text-sm">
                            Como miembro del <span className="text-blue-400 font-bold">Staff Médico</span>, el acceso a datos sensibles requiere la activación de la autenticación de dos factores (2FA).
                        </p>
                    </div>
                    <Link
                        href="/settings/security"
                        className="flex items-center justify-center gap-2 w-full h-14 bg-blue-600 text-white rounded-2xl font-black text-lg shadow-lg shadow-blue-900/40 hover:scale-[1.02] transition-transform"
                    >
                        Configurar 2FA Ahora
                    </Link>
                    <p className="text-[10px] text-blue-200/40 uppercase font-bold tracking-widest">Medsoccer Pro Security Protocol v1.2</p>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 via-blue-950 to-slate-900 p-4">
            <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10 pointer-events-none" />

            <div className="w-full max-w-md relative animate-fade-in-up">
                <div className="flex flex-col items-center mb-8">
                    <img src="/logo.png" alt="MedSoccer Pro" className="h-20 w-auto object-contain drop-shadow-lg opacity-80" />
                </div>

                <div className="bg-white/10 backdrop-blur-xl border border-white/10 rounded-[2rem] p-8 shadow-2xl">
                    <div className="text-center mb-8">
                        <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-blue-400/30">
                            <ShieldCheck className="w-8 h-8 text-blue-400" />
                        </div>
                        <h2 className="text-2xl font-bold text-white mb-2">Verificación en 2 Pasos</h2>
                        <p className="text-blue-200/60 text-sm">
                            Introduce el código de 6 dígitos de tu aplicación para continuar.
                        </p>
                    </div>

                    {hasPasskeys && (
                        <div className="mb-6">
                            <button
                                id="btn-passkey-verify"
                                type="button"
                                onClick={handlePasskeyVerify}
                                disabled={isVerifyingPasskey || loading}
                                className={`w-full ${hasTOTP ? 'bg-blue-500/20 hover:bg-blue-500/30 border-blue-500/30 text-blue-200' : 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg'} font-bold py-3 rounded-2xl border transition-all flex items-center justify-center gap-2 group`}
                            >
                                {isVerifyingPasskey ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Fingerprint className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                )}
                                {isVerifyingPasskey ? 'Verificando...' : 'Usar Biometría / Passkey'}
                            </button>
                            {hasTOTP && (
                                <div className="relative my-6">
                                    <div className="absolute inset-0 flex items-center">
                                        <div className="w-full border-t border-white/10"></div>
                                    </div>
                                    <div className="relative flex justify-center text-xs">
                                        <span className="px-2 bg-slate-900/50 text-blue-200/40 rounded-full backdrop-blur-sm">O usa tu código</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <form onSubmit={handleVerify} className="space-y-6">
                        {error && (
                            <div className="bg-red-500/10 border border-red-500/20 text-red-200 px-4 py-3 rounded-xl text-sm flex items-center gap-2 justify-center">
                                {error}
                            </div>
                        )}

                        {hasTOTP && (
                            <>
                                <div className="space-y-3">
                                    <label htmlFor="code" className="block text-sm font-bold text-blue-100/80 text-center">
                                        Código de Verificación
                                    </label>
                                    <div className="relative group max-w-[200px] mx-auto">
                                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-300">
                                            <KeyRound className="w-5 h-5" />
                                        </div>
                                        <input
                                            id="code"
                                            type="text"
                                            value={code}
                                            onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                                            className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white text-center text-xl tracking-[0.5em] focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all font-mono font-bold"
                                            placeholder="000000"
                                            autoComplete="one-time-code"
                                            inputMode="numeric"
                                            maxLength={6}
                                            autoFocus={!hasPasskeys}
                                            required
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading || code.length !== 6}
                                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2 mt-4"
                                >
                                    {loading ? (
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                    ) : (
                                        'Verificar acceso'
                                    )}
                                </button>
                            </>
                        )}
                    </form>

                    <div className="mt-6 text-center">
                        <button
                            onClick={handleGoToLogin}
                            disabled={loading}
                            className="text-xs text-blue-300/60 hover:text-white transition-colors cursor-pointer bg-transparent border-none outline-none disabled:opacity-50"
                        >
                            ← Volver al inicio de sesión
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}
