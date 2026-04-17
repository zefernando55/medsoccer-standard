import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import BodyCompositionClient from './BodyCompositionClient'

export default async function BodyCompositionPage() {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    // Get user profile and current organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    let organizationId = profile?.current_organization_id

    // Fallback for Super Admin
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com')) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').limit(1).single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No hay organización vinculada a este perfil.</div>
    }

    // Fetch players and body composition data in parallel
    const [playersRes, bodyCompRes] = await Promise.all([
        supabase
            .from('players')
            .select('id, name, number, photo_url, position')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .order('number'),
        supabase
            .from('body_composition')
            .select('*')
            .eq('organization_id', organizationId)
            .order('assessment_date', { ascending: false })
    ])

    const players = playersRes.data
    const bodyCompData = bodyCompRes.data

    return (
        <BodyCompositionClient
            bodyComposition={bodyCompData || []}
            players={players || []}
        />
    )
}
