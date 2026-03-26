'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ShieldAlert, ArrowRight, Smartphone } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function SecurityEnforcer({
    children,
    isVerified
}: {
    children: React.ReactNode
    isVerified?: boolean
}) {
    const supabase = createClient()
    const pathname = usePathname()
    const [status, setStatus] = useState<'loading' | 'safe' | 'locked'>(isVerified ? 'safe' : 'loading')
    const [userRole, setUserRole] = useState<string | null>(null)
    const [needsVerification, setNeedsVerification] = useState(false)
    const [lastCheckedPath, setLastCheckedPath] = useState<string | null>(null)

    useEffect(() => {
        // Only check if we haven't checked yet or if the path is significantly different (e.g. not just a query param)
        // Actually, security status shouldn't change between pages in the same session.
        if (status === 'safe' && /2fa_verified=true/.test(document.cookie)) {
            return
        }

        checkSecurity()
    }, []) // Run once on mount. The layout stays mounted during navigation.

    async function checkSecurity() {
        // Skip check for shared report pages, login, register, or security settings
        const isWhitelisted =
            pathname.includes('/share/') ||
            pathname.includes('/login') ||
            pathname.includes('/register') ||
            pathname.includes('/verify-2fa') ||
            pathname.includes('/security') ||
            pathname.includes('/settings/security')

        if (isWhitelisted) {
            setStatus('safe')
            return
        }

        // 🛡️ REGLA DE ORO: Si ya estamos verificados por cookie, NO HACER NADA MÁS.
        if (typeof document !== 'undefined' && /2fa_verified=true/.test(document.cookie)) {
            setStatus('safe')
            return
        }

        console.log('🛡️ SecurityEnforcer: Checking path', pathname)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                console.log('🛡️ SecurityEnforcer: No user session found')
                setStatus('safe')
                return
            }

            // 1. Get user profile/role from local storage first if possible for speed? 
            // Better to fetch fresh but maybe parallelize requests.
            const [profileRes, settingsRes, twoFARes, webAuthnRes, nativeFactorsRes] = await Promise.all([
                supabase.from('profiles').select('role').eq('id', user.id).single(),
                supabase.from('security_settings').select('require_2fa').single(),
                supabase.from('user_2fa').select('enabled').eq('user_id', user.id).maybeSingle(),
                supabase.from('webauthn_credentials').select('id').eq('user_id', user.id).limit(1),
                supabase.auth.mfa.listFactors()
            ])

            const profile = profileRes.data
            const settings = settingsRes.data
            const twoFA = twoFARes.data
            const webAuthn = webAuthnRes.data
            const nativeFactors = nativeFactorsRes.data

            console.log('🛡️ SecurityEnforcer: User role:', profile?.role)
            setUserRole(profile?.role || null)

            // Roles that REQUIRE 2FA
            const sensitiveRoles = ['superadmin', 'admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'podologo']
            const isSensitiveRole = sensitiveRoles.includes(profile?.role || '')

            const isRequired = settings?.require_2fa || isSensitiveRole
            console.log('🛡️ SecurityEnforcer: 2FA required for this user?', isRequired)

            if (!isRequired) {
                setStatus('safe')
                return
            }

            const hasNativeMFA = nativeFactors?.all?.some(f => f.status === 'verified')
            const hasAnyMFA = !!(twoFA?.enabled || (webAuthn && webAuthn.length > 0) || hasNativeMFA)

            if (hasAnyMFA) {
                const isVerified = /2fa_verified=true/.test(document.cookie)
                if (isVerified) {
                    setStatus('safe')
                } else {
                    setStatus('locked')
                    setNeedsVerification(true)
                }
            } else {
                setStatus('locked')
                setNeedsVerification(false)
            }
        } catch (error) {
            console.error('❌ Error in SecurityEnforcer:', error)
            // SECURITY FALLBACK: If authentication or security check fails,
            // we MUST lock the screen as a safety measure instead of letting the user in.
            setStatus('locked')
            setNeedsVerification(true)
        }
    }

    if (status === 'loading') {
        return (
            <div className="fixed inset-0 bg-white dark:bg-black z-[99999] flex flex-col items-center justify-center space-y-4">
                <div className="relative">
                    <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                    <ShieldAlert className="w-6 h-6 text-primary absolute inset-0 m-auto" />
                </div>
                <div className="text-center">
                    <p className="text-xs font-black uppercase tracking-[0.3em] text-foreground/40 animate-pulse">Verificando Seguridad</p>
                </div>
            </div>
        )
    }

    if (status === 'locked') {
        return (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-500">
                <div className="bg-card border-2 border-primary/20 max-w-lg w-full rounded-3xl shadow-2xl p-8 text-center space-y-6">
                    <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
                        <ShieldAlert className="w-10 h-10 text-primary" />
                    </div>

                    <div className="space-y-2">
                        <h2 className="text-2xl font-black text-foreground uppercase tracking-tight">Seguridad Requerida</h2>
                        <p className="text-muted-foreground">
                            Como miembro del <span className="text-primary font-bold">Staff Médico</span>, el acceso a datos sensibles requiere la activación de la autenticación de dos factores (2FA).
                        </p>
                    </div>

                    <div className="bg-muted p-4 rounded-2xl flex items-start gap-3 text-left">
                        <Smartphone className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                        <p className="text-xs text-muted-foreground">
                            Esto protege el historial de los jugadores y cumple con las normativas internacionales de protección de datos médicos.
                        </p>
                    </div>

                    <Link
                        href={needsVerification ? "/verify-2fa" : "/settings/security"}
                        className="flex items-center justify-center gap-2 w-full h-14 bg-primary text-white rounded-2xl font-black text-lg shadow-lg shadow-blue-900/20 hover:scale-[1.02] transition-transform"
                    >
                        {needsVerification ? 'Verificar Identidad' : 'Configurar 2FA Ahora'}
                        <ArrowRight className="w-5 h-5" />
                    </Link>

                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">
                        Medsoccer Pro Security Protocol v1.2
                    </p>
                </div>
            </div>
        )
    }

    return <>{children}</>
}
