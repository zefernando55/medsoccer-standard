import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ImportVALDClient from '@/components/ImportVALDClient'

export default async function ImportVALDPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // 1. Get user profile and organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    // 2. Role Check
    const allowedRoles = ['admin', 'owner', 'fisio', 'readaptador', 'preparador', 'superadmin']
    const isMainUser = user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com'
    const canManage = isMainUser || allowedRoles.includes(profile?.role || '')

    if (!canManage) {
        return (
            <div className="p-8 text-center text-gray-500 font-bold">
                No tienes permisos para acceder a la importación de VALD.
            </div>
        )
    }

    // 3. Plan Check
    const { data: org } = await supabase
        .from('organizations')
        .select('subscription_plan')
        .eq('id', profile?.current_organization_id)
        .single()

    const isProfessional = org?.subscription_plan === 'professional' || org?.subscription_plan === 'enterprise' || isMainUser

    if (!isProfessional) {
        return (
            <div className="p-8 text-center text-gray-500">
                Esta función requiere el Plan Profesional.
            </div>
        )
    }

    return <ImportVALDClient />
}
