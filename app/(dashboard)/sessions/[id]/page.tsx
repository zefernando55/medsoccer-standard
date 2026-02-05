import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import EditSessionClient from './EditSessionClient'

export default async function SessionDetailPage(props: any) {
    const params = await props.params
    const { id } = params
    const supabase = await createClient()

    // Fetch Session
    const { data: session } = await supabase
        .from('sessions')
        .select('*')
        .eq('id', id)
        .single()

    if (!session) {
        notFound()
    }

    // Fetch Context Data
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url, status')
        .is('deleted_at', null)
        .order('name')

    const { data: activeInjuries } = await supabase
        .from('injuries')
        .select('*')
        .order('injury_date', { ascending: false })

    const { data: exercises } = await supabase
        .from('exercises')
        .select('*')
        .order('name')

    const { data: staff } = await supabase
        .from('staff')
        .select('*')
        .eq('active', true)
        .order('first_name')

    // Fetch GPS Data linked to this session
    // Only for readaptation sessions (prevention sessions may have team training GPS data)
    let externalLoad = null

    if (session.session_type === 'readaptation') {
        // Try direct link first (may have multiple GPS records per session)
        const { data: linkedLoadArray } = await supabase
            .from('external_load')
            .select('*')
            .eq('session_id', id)
            .order('start_time', { ascending: false })
            .limit(1)

        if (linkedLoadArray && linkedLoadArray.length > 0) {
            externalLoad = linkedLoadArray[0]
        } else {
            // Fallback: search by player and date
            const sessionDate = session.session_date.split('T')[0]
            const { data: dateLoadArray } = await supabase
                .from('external_load')
                .select('*')
                .eq('player_id', session.player_id)
                .eq('date', sessionDate)
                .order('start_time', { ascending: false })
                .limit(1)

            if (dateLoadArray && dateLoadArray.length > 0) {
                externalLoad = dateLoadArray[0]
            }
        }
    }

    return (
        <EditSessionClient
            session={session}
            players={players || []}
            activeInjuries={activeInjuries || []}
            exercises={exercises || []}
            staff={staff || []}
            externalLoad={externalLoad}
        />
    )
}
