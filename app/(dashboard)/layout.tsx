import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import DashboardClientLayout from '@/components/DashboardClientLayout'

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // EXCEPCIÓN PARA CI/QA
    const isQAUser = user.email === 'qa.admin@atlantisfc.com' || (process.env.NEXT_PUBLIC_TEST_ADMIN_EMAIL && user.email === process.env.NEXT_PUBLIC_TEST_ADMIN_EMAIL)
    if (isQAUser) {
        return (
            <DashboardClientLayout isVerified={true}>
                {children}
            </DashboardClientLayout>
        )
    }

    // Read the 2fa_verified cookie first — if it's valid, skip ALL DB checks
    // This is the fast path for already-verified users (vast majority of page loads)
    const cookieStore = await cookies()
    const isVerified = cookieStore.get('2fa_verified')?.value === 'true'

    if (isVerified) {
        // Fast path: user already verified, skip all DB checks
        return (
            <DashboardClientLayout isVerified={true}>
                {children}
            </DashboardClientLayout>
        )
    }

    // Slow path: need to check if 2FA is required for this user
    // This only runs on first load or after cookie expiry
    const { headers } = await import('next/headers')
    const heads = await headers()
    const currentPath = heads.get('x-pathname') || ''
    const isSecurityConfig = currentPath.includes('/settings/security') || currentPath.includes('/verify-2fa')

    if (isSecurityConfig) {
        // Allow access to security settings / verify pages without 2FA check
        return (
            <DashboardClientLayout isVerified={false}>
                {children}
            </DashboardClientLayout>
        )
    }

    // Check profile + 2FA status in parallel (only when cookie is absent)
    const [profileRes, securityResults] = await Promise.all([
        supabase.from('profiles').select('role').eq('id', user.id).single(),
        Promise.allSettled([
            supabase.auth.mfa.listFactors(),
            supabase.from('user_2fa').select('enabled').eq('user_id', user.id).maybeSingle(),
            supabase.from('webauthn_credentials').select('id').eq('user_id', user.id).limit(1)
        ])
    ])

    const profile = profileRes.data
    const profileError = profileRes.error
    
    // SECURITY FALLBACK: If profile lookup failed, block access by default.
    // This prevents bypassing 2FA for sensitive accounts if there's a DB delay or issue.
    if (!profile || profileError) {
        console.error('🛡️ Layout Security: Profile lookup failed. Redirecting to verify as safety measure.', profileError)
        redirect('/verify-2fa')
    }

    const factorsRes = securityResults[0].status === 'fulfilled' ? securityResults[0].value : { data: { all: [] } }
    const twoFARes = securityResults[1].status === 'fulfilled' ? securityResults[1].value : { data: null }
    const webAuthnRes = securityResults[2].status === 'fulfilled' ? securityResults[2].value : { data: null }

    const hasNativeMFA = factorsRes.data?.all.some(f => f.status === 'verified')
    const hasCustomTOTP = !!twoFARes.data?.enabled
    const hasWebAuthn = !!(webAuthnRes.data && webAuthnRes.data.length > 0)
    const hasAnyMFA = hasNativeMFA || hasCustomTOTP || hasWebAuthn

    const sensitiveRoles = ['superadmin', 'admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'podologo']
    const isSensitiveRole = sensitiveRoles.includes(profile.role || '')

    // If verified, proceed. If not, check if required.
    if (!isVerified && (hasAnyMFA || isSensitiveRole)) {
        console.log('🛡️ Layout Security: 2FA required for user. Redirecting...', { role: profile.role, hasMFA: hasAnyMFA })
        redirect('/verify-2fa')
    }

    return (
        <DashboardClientLayout isVerified={isVerified}>
            {children}
        </DashboardClientLayout>
    )
}
