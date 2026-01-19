import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import LoadPlayerDashboard from '@/components/LoadPlayerDashboard'

export default async function LoadPlayerPage(props: {
    params: Promise<{ playerId: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const params = await props.params
    const { playerId } = params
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
        .eq('id', playerId)
        .single()

    if (!player) {
        redirect('/load')
    }

    // Get all external load sessions for this player
    const { data: sessions } = await supabase
        .from('external_load')
        .select('*')
        .eq('player_id', playerId)
        .order('date', { ascending: false })

    return <LoadPlayerDashboard player={player} sessions={sessions || []} />
}
