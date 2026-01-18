import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PlayersPageClient from '@/components/PlayersPageClient'

export default async function PlayersPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get user role
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

    // Get players based on role
    let playersQuery = supabase
        .from('players')
        .select('*')
        .is('deleted_at', null)

    // If user is a player, only show their own profile
    if (profile?.role === 'jugador') {
        playersQuery = playersQuery.eq('user_id', user.id)
    }

    const { data: players } = await playersQuery.order('name')

    // Fetch active incidents & Today's wellness for alerts
    const { data: incidents } = await supabase.from('incidents').select('*').eq('active', true)

    // Fetch active injuries to determine real status
    const { data: activeInjuries } = await supabase
        .from('injuries')
        .select('id, player_id, competitive_discharge_date')
        .is('actual_recovery_date', null)
        .is('deleted_at', null)

    const { data: wellness } = await supabase.from('wellness_logs').select('*').eq('log_date', new Date().toISOString().split('T')[0])

    return (
        <PlayersPageClient
            initialPlayers={players || []}
            userRole={profile?.role}
            incidents={incidents || []}
            activeInjuries={activeInjuries || []}
            wellness={wellness || []}
        />
    )
}
