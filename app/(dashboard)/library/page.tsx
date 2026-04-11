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

    // 2. Parallelize ALL remaining fetches
    const [exercisesRes, sessionsRes, methodologyPhasesRes, methodologyTypesRes] = await Promise.all([
        supabase
            .from('exercises')
            .select('id, name, type, subtype, material, description, photo_url, media_url')
            .eq('organization_id', organizationId)
            .order('name'),
        supabase
            .from('sessions')
            .select('exercises')
            .eq('organization_id', organizationId)
            .order('created_at', { ascending: false })
            .limit(100),
        supabase
            .from('methodology_phases')
            .select('*')
            .or(`organization_id.eq.${organizationId},organization_id.is.null`)
            .order('sort_order'),
        supabase
            .from('methodology_exercise_types')
            .select('*')
            .or(`organization_id.eq.${organizationId},organization_id.is.null`)
            .order('sort_order')
    ])

    const exercises = exercisesRes.data || []
    const sessions = sessionsRes.data || []
    const methodologyData = {
        phases: methodologyPhasesRes.data || [],
        exerciseTypes: methodologyTypesRes.data || [],
        treatments: [] // Not needed for library but for type safety if used
    }

    return (
        <ExerciseLibraryClient
            exercises={exercises}
            sessions={sessions}
            methodologyData={methodologyData}
        />
    )
}
