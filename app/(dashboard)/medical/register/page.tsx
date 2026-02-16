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
        .select('role')
        .eq('id', user.id)
        .single()

    const role = profile?.role
    const allowedRoles = ['medico', 'admin', 'owner', 'superadmin']

    if (!role || !allowedRoles.includes(role)) {
        redirect('/medical')
    }

    // Fetch players for the selector
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url, status')
        .is('deleted_at', null)
        .order('name')

    return (
        <UnifiedMedicalRegistrationClient players={players || []} />
    )
}
