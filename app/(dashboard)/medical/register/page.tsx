import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import UnifiedMedicalRegistrationClient from '@/components/UnifiedMedicalRegistrationClient'

export default async function UnifiedRegistrationPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    const role = profile?.role
    const organizationId = profile?.current_organization_id
    const allowedRoles = ['medico', 'admin', 'owner', 'superadmin']

    if (!role || !allowedRoles.includes(role)) {
        redirect('/medical')
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No se ha seleccionado ninguna organización.</div>
    }

    // Fetch players for the selector
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url, status')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('name')

    return (
        <UnifiedMedicalRegistrationClient players={players || []} />
    )
}
