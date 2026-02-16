import { createClient } from '@/lib/supabase/server'
import NewSessionClient from './NewSessionClient'

export default async function NewSessionPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
    const supabase = await createClient()
    const { copy_from } = await searchParams

    let initialSessionData = null
    if (copy_from && typeof copy_from === 'string') {
        const { data } = await supabase
            .from('sessions')
            .select('*')
            .eq('id', copy_from)
            .single()

        if (data) {
            // Remove ID and dates to avoid confusion, though NewSessionClient handles ID removal too.
            const { id, created_at, updated_at, session_date, ...rest } = data
            // We keep session_date? Or set to today? Usually duplication implies setting a new date.
            // But NewSessionClient might want to use the old date as a reference or default to today.
            // Let's pass it as is, and let NewSessionClient decide (it defaults to today if not provided, usually).
            // Actually SessionForm defaults session_date to initialData.session_date if present.
            // For duplication, we probably want TODAY's date, not the old date.
            // So let's override session_date to null or today.

            initialSessionData = {
                ...rest,
                session_date: new Date().toISOString().split('T')[0], // Default to today for duplicate
                // exercises is string or JSON, SessionForm handles it.
            }
        }
    }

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
            initialData={initialSessionData || undefined}
        />
    )
}
