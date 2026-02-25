import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import TechniqueLibraryClient from '@/components/physiotherapy/TechniqueLibraryClient'

export default async function PhysioTechniquesPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select('current_organization_id, role')
        .eq('id', user.id)
        .single()

    let organizationId = profile?.current_organization_id

    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com')) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').limit(1).single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No hay organización vinculada a este perfil.</div>
    }

    // Get techniques
    const { data: techniques } = await supabase
        .from('physio_techniques')
        .select('*')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('name')

    // Get usage stats (from treatment_techniques)
    const { data: usage } = await supabase
        .from('treatment_techniques')
        .select('*, treatment:treatments!inner(organization_id)')
        .eq('treatment.organization_id', organizationId)

    return (
        <TechniqueLibraryClient
            techniques={techniques || []}
            usage={usage || []}
        />
    )
}
