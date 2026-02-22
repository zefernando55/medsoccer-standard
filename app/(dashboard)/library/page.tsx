import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ExerciseLibraryClient from '@/components/ExerciseLibraryClient'

export default async function LibraryPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get user profile and organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    let organizationId = profile?.current_organization_id

    // Fallback for Super Admin
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com')) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').limit(1).single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No hay organización vinculada a este perfil.</div>
    }

    const { data: exercises } = await supabase
        .from('exercises')
        .select('*')
        .eq('organization_id', organizationId)
        .order('name')

    // Fetch sessions to calculate exercise usage
    const { data: sessions } = await supabase
        .from('sessions')
        .select('exercises')
        .eq('organization_id', organizationId)

    return (
        <ExerciseLibraryClient
            exercises={exercises || []}
            sessions={sessions || []}
        />
    )
}
