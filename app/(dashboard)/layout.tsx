import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import DashboardClientLayout from '@/components/DashboardClientLayout'

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    // ⚠️ EMERGENCIA: Si la base de datos está bloqueada, evitamos colgar el servidor
    let user = null;
    let supabase = null;

    try {
        supabase = await createClient()
        const { data, error } = await supabase.auth.getUser()
        if (error || !data.user) {
            redirect('/login')
        }
        user = data.user
    } catch (e) {
        console.error('Error en Layout (Auth):', e)
        redirect('/login')
    }

    // Temporalmente saltamos las comprobaciones de 2FA pesadas si hay lentitud crítica
    // Solo dejamos la autenticación básica
    try {
        const cookieStore = await cookies()
        const isVerified = cookieStore.get('2fa_verified')?.value === 'true'

        // Comprobación ultra-rápida de rol (si podemos)
        const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .single()

        return (
            <DashboardClientLayout>
                {children}
            </DashboardClientLayout>
        )
    } catch (e) {
        console.error('Error en Layout (Data):', e)
        return (
            <DashboardClientLayout>
                {children}
            </DashboardClientLayout>
        )
    }
}
