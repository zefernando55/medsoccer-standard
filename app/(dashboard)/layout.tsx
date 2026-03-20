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

    // 🛡️ ACCESO RESTRINGIDO - SERVIDOR
    const cookieStore = await cookies()
    const isVerified = cookieStore.get('2fa_verified')?.value === 'true'

    // 1. Obtener perfil y configuración (Paralelizado para velocidad)
    const [profileRes, settingsRes] = await Promise.all([
        supabase.from('profiles').select('role').eq('id', user.id).single(),
        supabase.from('security_settings').select('require_2fa').maybeSingle()
    ])

    const profile = profileRes.data
    const settings = settingsRes.data

    // 2. Comprobar si tiene algún método de 2FA activo (Robusto con allSettled)
    const securityResults = await Promise.allSettled([
        supabase.auth.mfa.listFactors(),
        supabase.from('user_2fa').select('enabled').eq('user_id', user.id).maybeSingle(),
        supabase.from('webauthn_credentials').select('id').eq('user_id', user.id).limit(1)
    ])

    const factorsRes = securityResults[0].status === 'fulfilled' ? securityResults[0].value : { data: { all: [] } }
    const twoFARes = securityResults[1].status === 'fulfilled' ? securityResults[1].value : { data: null }
    const webAuthnRes = securityResults[2].status === 'fulfilled' ? securityResults[2].value : { data: null }

    const hasNativeMFA = factorsRes.data?.all.some(f => f.status === 'verified')
    const hasCustomTOTP = !!twoFARes.data?.enabled
    const hasWebAuthn = !!(webAuthnRes.data && webAuthnRes.data.length > 0)

    const hasAnyMFA = hasNativeMFA || hasCustomTOTP || hasWebAuthn

    const sensitiveRoles = ['superadmin', 'admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'podologo']
    const isSensitiveRole = sensitiveRoles.includes(profile?.role || '')
    const isRequired = settings?.require_2fa || isSensitiveRole

    // 🛡️ BLOQUEO TOTAL: Si tiene 2FA o es un ROL SENSIBLE, debe estar verificado.
    // EXCEPCIÓN: Permitir acceso a la configuración de seguridad para que puedan activar el 2FA inicialmente
    const { headers } = await import('next/headers')
    const heads = await headers()
    const currentPath = heads.get('x-pathname') || ''
    const isSecurityConfig = currentPath.includes('/settings/security') || currentPath.includes('/verify-2fa')

    if ((hasAnyMFA || isRequired) && !isVerified && !isSecurityConfig) {
        redirect('/verify-2fa')
    }

    return (
        <DashboardClientLayout isVerified={isVerified}>
            {children}
        </DashboardClientLayout>
    )
}
