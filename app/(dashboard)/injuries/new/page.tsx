
import { createClient } from '@/lib/supabase/server'
import NewInjuryClient from '@/components/NewInjuryClient'

export default async function NewInjuryPage() {
    const supabase = await createClient()

    // Fetch active players
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url, status')
        .is('deleted_at', null)
        .order('name')

    return (
        <NewInjuryClient players={players || []} />
    )
}
