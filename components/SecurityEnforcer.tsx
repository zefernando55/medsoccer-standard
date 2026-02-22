'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ShieldAlert, ArrowRight, Smartphone } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function SecurityEnforcer() {
    const supabase = createClient()
    const pathname = usePathname()
    const [status, setStatus] = useState<'loading' | 'safe' | 'locked'>('loading')
    const [userRole, setUserRole] = useState<string | null>(null)
    const [needsVerification, setNeedsVerification] = useState(false)

    useEffect(() => {
        checkSecurity()
    }, [pathname])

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

        console.log('🛡️ SecurityEnforcer: Checking path', pathname)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                console.log('🛡️ SecurityEnforcer: No user session found')
                setStatus('safe')
                return
            }

            // 1. Get user profile/role
            const { data: profile } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .single()

            console.log('🛡️ SecurityEnforcer: User role:', profile?.role)
            setUserRole(profile?.role || null)

            // Roles that REQUIRE 2FA
            const sensitiveRoles = ['superadmin', 'admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'podologo']
            const isSensitiveRole = sensitiveRoles.includes(profile?.role || '')

            // 2. Check if 2FA settings REQUIRE it globally or for this org
            const { data: settings } = await supabase
                .from('security_settings')
                .select('require_2fa')
                .single()

            const isRequired = settings?.require_2fa || isSensitiveRole // For now, we force it for sensitive roles
            console.log('🛡️ SecurityEnforcer: 2FA required for this user?', isRequired)

            if (!isRequired) {
                setStatus('safe')
                return
            }

            // 3. Check if user actually has it enabled AND if they verified it in this session
            const { data: twoFA } = await supabase
                .from('user_2fa')
                .select('enabled')
                .eq('user_id', user.id)
                .maybeSingle()

            const { data: webAuthn } = await supabase
                .from('webauthn_credentials')
                .select('id')
                .eq('user_id', user.id)
                .limit(1)

            // 3.1 Also check Native Supabase MFA Factors
            const { data: nativeFactors } = await supabase.auth.mfa.listFactors()
            const hasNativeMFA = nativeFactors?.all?.some(f => f.status === 'verified')

            const hasAnyMFA = !!(twoFA?.enabled || (webAuthn && webAuthn.length > 0) || hasNativeMFA)

            console.log('🛡️ SecurityEnforcer Diagnostic:', {
                role: profile?.role,
                isRequired,
                hasAnyMFA,
                custom2FA: twoFA?.enabled,
                customWebAuthn: webAuthn && webAuthn.length > 0,
                nativeMFA: hasNativeMFA,
                nativeFactorCount: nativeFactors?.all?.length
            })

            if (hasAnyMFA) {
                // Check for verification cookie
                const isVerified = /2fa_verified=true/.test(document.cookie)
                console.log('🛡️ SecurityEnforcer: 2FA verified in this session?', isVerified)

                if (isVerified) {
                    setStatus('safe')
                } else {
                    console.log('🛡️ SecurityEnforcer: LOCKING - Needs verification')
                    setStatus('locked')
                    setNeedsVerification(true)
                }
            } else {
                console.log('🛡️ SecurityEnforcer: LOCKING - Needs to setup MFA')
                setStatus('locked')
                setNeedsVerification(false)
            }
        } catch (error) {
            console.error('❌ Error in SecurityEnforcer:', error)
            setStatus('safe') // Fallback to safe to not block users on DB errors
        }
    }

    if (status === 'loading' || status === 'safe') return null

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
