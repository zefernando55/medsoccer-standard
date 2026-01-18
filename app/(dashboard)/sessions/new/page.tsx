import { createClient } from '@/lib/supabase/server'
import NewSessionClient from './NewSessionClient'

export default async function NewSessionPage() {
    const supabase = await createClient()

    // 1. Fetch Players
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url, status')
        .is('deleted_at', null)
        .order('name')

    // 2. Fetch Active Injuries
    const { data: activeInjuries } = await supabase
        .from('injuries')
        .select('*')
        .is('actual_recovery_date', null)
        .order('injury_date', { ascending: false })

    // 3. Fetch Exercises
    const { data: exercises } = await supabase
        .from('exercises')
        .select('*')
        .order('name')

    // 4. Fetch Staff
    const { data: staff } = await supabase
        .from('staff')
        .select('*')
        .eq('active', true)
        .order('first_name')

    return (
        <NewSessionClient
            players={players || []}
            activeInjuries={activeInjuries || []}
            exercises={exercises || []}
            staff={staff || []}
        />
    )
}
