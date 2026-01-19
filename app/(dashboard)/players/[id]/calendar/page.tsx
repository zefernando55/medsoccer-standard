import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PlayerCalendar from '@/components/PlayerCalendar'

export default async function PlayerCalendarPage(props: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const params = await props.params
    const { id } = params
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get player info
    const { data: player } = await supabase
        .from('players')
        .select('id, name, number, position, photo_url')
        .eq('id', id)
        .single()

    if (!player) {
        redirect('/players')
    }

    // Get user profile to check role
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

    return (
        <PlayerCalendar
            player={player}
            userRole={profile?.role || 'player'}
        />
    )
}
