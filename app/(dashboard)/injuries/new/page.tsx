
import { createClient } from '@/lib/supabase/server'
import NewInjuryClient from '@/components/NewInjuryClient'

export default async function NewInjuryPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        return null
    }

    // Get user profile to find current organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('current_organization_id, role')
        .eq('id', user.id)
        .single()

    let organizationId = profile?.current_organization_id

    // Fallback for Super Admin
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com')) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').order('created_at', { ascending: true }).limit(1).single()
        if (firstOrg) organizationId = firstOrg.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">Debe seleccionar una organización para crear una lesión.</div>
    }

    // Fetch active players for the current organization
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url, status')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('name')

    return (
        <NewInjuryClient players={players || []} />
    )
}
