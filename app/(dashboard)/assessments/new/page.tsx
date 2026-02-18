import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import NewAssessmentClient from '@/components/NewAssessmentClient'
import { hasPermission, Role } from '@/lib/permissions'

export const dynamic = 'force-dynamic'

export default async function NewAssessmentPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get user profile to check role
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

    const role = profile?.role as Role

    // Security check: must have create permission for assessments
    if (!hasPermission(role, 'assessments', 'create')) {
        redirect('/assessments')
    }

    // Get all players
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .is('deleted_at', null)
        .order('number')

    return <NewAssessmentClient players={players || []} />
}
