import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import NewAssessmentClient from '@/components/NewAssessmentClient'

export const dynamic = 'force-dynamic'

export default async function NewAssessmentPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get all players
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .is('deleted_at', null)
        .order('number')

    return <NewAssessmentClient players={players || []} />
}
