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
    const router = useRouter()
    const supabase = createClient()
    const { trustDevice } = useTrustedDevice()

    const [hasPasskeys, setHasPasskeys] = useState(false)
    const [isVerifyingPasskey, setIsVerifyingPasskey] = useState(false)
    const { authenticate: customWebAuthnVerify, hasCredentials: hasCustomPasskeys } = useWebAuthn()


    useEffect(() => {
        const checkPasskeys = async () => {
            if (window.PublicKeyCredential) {
                const { data, error } = await supabase.auth.mfa.listFactors()
                if (!error) {
                    const webauthnFactors = data.all.filter(f => f.factor_type === 'webauthn' && f.status === 'verified')
                    if (webauthnFactors.length > 0) {
                        setHasPasskeys(true)
                        return
                    }
                }

                // If native not found, hasCustomPasskeys will be checked by useWebAuthn automatically
                // but we might want to sync the hasPasskeys state
                if (hasCustomPasskeys) {
                    setHasPasskeys(true)
                }
            }
        }
        checkPasskeys()
    }, [supabase, hasCustomPasskeys])

    /* 
    useEffect(() => {
        // Auto-trigger Passkey verification if it exists. 
        // DISABLED: Browsers block WebAuthn calls without direct user gesture (NotAllowedError).
        if (hasPasskeys && !isVerifyingPasskey) {
            handlePasskeyVerify()
        }
    }, [hasPasskeys])
    */

    const handlePasskeyVerify = async () => {
        setIsVerifyingPasskey(true)
        setError(null)
        try {
            // 1. Try Native Supabase MFA First
            const { data: factors, error: listError } = await supabase.auth.mfa.listFactors()
            const webauthnFactor = factors?.all.find(f => f.factor_type === 'webauthn' && f.status === 'verified')

            if (webauthnFactor) {
                // ... (existing native verification logic)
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

            // Success common path
            const shouldRemember = sessionStorage.getItem('remember_device_after_2fa')
            const userId = sessionStorage.getItem('user_id_for_trust') || (await supabase.auth.getUser()).data.user?.id

            if (shouldRemember === 'true' && userId) {
                await trustDevice(userId)
                sessionStorage.removeItem('remember_device_after_2fa')
                sessionStorage.removeItem('user_id_for_trust')
            }

            // Set verification cookie manually for custom WebAuthn if needed
            document.cookie = `2fa_verified=true; path=/; max-age=3600; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`

            router.push('/')
            router.refresh()

        } catch (error: any) {
            console.error('❌ Error en verificación Passkey:', error)

            // Helpful error messages for common WebAuthn issues
            if (error.name === 'NotAllowedError') {
                setError('Acceso denegado: El navegador bloqueó la solicitud. Esto ocurre si cancelas el prompt o si estás usando una Passkey registrada en otra dirección (ej: de Vercel en Local).')
            } else if (error.name === 'SecurityError') {
                setError('Error de seguridad: El dominio no coincide con el registrado en la Passkey.')
            } else {
                setError(error.message || 'Error al verificar Passkey')
            }
        } finally {
            setIsVerifyingPasskey(false)
        }
    }

    const handleVerify = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)
        setLoading(true)

        try {
            const { data: { user } } = await supabase.auth.getUser()

            if (!user) {
                router.push('/login')
                return
            }

            // Verify with secure endpoint (server fetches secret)
            const response = await fetch('/api/auth/2fa/validate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: code.replace(/\s/g, '')
                })
            })

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.error || 'Código incorrecto')
            }

            // Check if we should trust this device
            const shouldRemember = sessionStorage.getItem('remember_device_after_2fa')
            const userId = sessionStorage.getItem('user_id_for_trust')
            if (shouldRemember === 'true' && userId) {
                await trustDevice(userId)
                sessionStorage.removeItem('remember_device_after_2fa')
                sessionStorage.removeItem('user_id_for_trust')
            }

            // Success!
            router.push('/')
            router.refresh()

        } catch (err: any) {
            console.error(err)
            setError(err.message || 'Error al verificar código')
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 via-blue-950 to-slate-900 p-4">
            {/* Background Pattern */}
            <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10 pointer-events-none" />

            <div className="w-full max-w-md relative animate-fade-in-up">
                {/* Logo Section */}
                <div className="flex flex-col items-center mb-8">
                    <img src="/logo.png" alt="MedSoccer Pro" className="h-20 w-auto object-contain drop-shadow-lg opacity-80" />
                </div>

                {/* Verification Card */}
                <div className="bg-white/10 backdrop-blur-xl border border-white/10 rounded-[2rem] p-8 shadow-2xl">
                    <div className="text-center mb-8">
                        <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-blue-400/30">
                            <ShieldCheck className="w-8 h-8 text-blue-400" />
                        </div>
                        <h2 className="text-2xl font-bold text-white mb-2">Verificación en 2 Pasos</h2>
                        <p className="text-blue-200/60 text-sm">
                            Introduce el código de 6 dígitos de tu aplicación de autenticación para continuar.
                        </p>
                    </div>

                    {hasPasskeys && (
                        <div className="mb-6">
                            <button
                                type="button"
                                onClick={handlePasskeyVerify}
                                disabled={isVerifyingPasskey || loading}
                                className="w-full bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-200 font-bold py-3 rounded-2xl transition-all flex items-center justify-center gap-2 group"
                            >
                                {isVerifyingPasskey ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Fingerprint className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                )}
                                Usar Biometría / Passkey
                            </button>
                            <div className="relative my-6">
                                <div className="absolute inset-0 flex items-center">
                                    <div className="w-full border-t border-white/10"></div>
                                </div>
                                <div className="relative flex justify-center text-xs">
                                    <span className="px-2 bg-slate-900/50 text-blue-200/40 rounded-full backdrop-blur-sm">O usa tu código</span>
                                </div>
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleVerify} className="space-y-6">
                        {error && (
                            <div className="bg-red-500/10 border border-red-500/20 text-red-200 px-4 py-3 rounded-xl text-sm flex items-center gap-2 justify-center">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                                {error}
                            </div>
                        )}

                        <div className="space-y-3">
                            <label htmlFor="code" className="block text-sm font-bold text-blue-100/80 text-center">
                                Código de Verificación
                            </label>
                            <div className="relative group max-w-[200px] mx-auto">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-300 transition-colors">
                                    <KeyRound className="w-5 h-5" />
                                </div>
                                <input
                                    id="code"
                                    type="text"
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white text-center text-xl tracking-[0.5em] placeholder:tracking-normal placeholder:text-blue-200/20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all font-mono font-bold"
                                    placeholder="000000"
                                    autoComplete="one-time-code"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    maxLength={6}
                                    autoFocus={!hasPasskeys}
                                    required
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading || code.length !== 6}
                            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-blue-900/40 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-4"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    Verificando...
                                </>
                            ) : (
                                'Verificar acceso'
                            )}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <Link href="/login" className="text-xs text-blue-300/60 hover:text-white transition-colors">
                            ← Volver al inicio de sesión
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    )
}
