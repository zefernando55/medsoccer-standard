import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import SessionsPageClient from '@/components/SessionsPageClient'

export default async function SessionsPage() {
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

    const canManage = profile?.role === 'admin' || profile?.role === 'preparador'

    // Get ALL sessions (Rehab + Prevention)
    const { data: sessions } = await supabase
        .from('sessions')
        .select(`
            *,
            player:players(id, name, number, photo_url),
            injury:injuries(id, diagnosis)
        `)
        .order('session_date', { ascending: false })
        .limit(50)

    // Get Active Players
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .is('deleted_at', null)
        .order('name')

    // Get Active Injuries (for linking Rehab)
    const { data: activeInjuries } = await supabase
        .from('injuries')
        .select('id, diagnosis, player_id, injury_date')
        .is('actual_recovery_date', null)
        .order('injury_date', { ascending: false })

    // Get Exercises for Dropdown
    const { data: exercises } = await supabase
        .from('exercises')
        .select('*')
        .order('name')

    return (
        <SessionsPageClient
            sessions={sessions || []}
            players={players || []}
            activeInjuries={activeInjuries || []}
            canManage={canManage}
            exercises={exercises || []}
        />
    )
}
