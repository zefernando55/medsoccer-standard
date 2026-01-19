import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import EditSessionClient from './EditSessionClient'

export default async function SessionDetailPage(props: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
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

    // Fetch GPS Data linked to this day/player
    const { data: externalLoad } = await supabase
        .from('external_load')
        .select('*')
        .eq('player_id', session.player_id)
        .eq('date', session.session_date)
        .maybeSingle()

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
