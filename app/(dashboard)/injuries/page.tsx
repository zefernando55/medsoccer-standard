import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import InjuriesPageClient from '@/components/InjuriesPageClient'

export default async function InjuriesPage() {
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

    const canManage = profile?.role === 'admin' || profile?.role === 'fisio'

    // Get injuries with player info
    const { data: injuries } = await supabase
        .from('injuries')
        .select(`
      *,
      player:players(id, name, number, photo_url, status)
    `)
        .is('deleted_at', null)
        .order('injury_date', { ascending: false })
    // Get treatments for calendar overlay
    const { data: treatments } = await supabase
        .from('treatments')
        .select('id, treatment_date, technique, player_id, injury_id')
        .is('deleted_at', null)

    // Get all sessions for load calculation (A:C ratio)
    // Try with deleted_at filter first, fallback without it if column doesn't exist
    let sessions = null
    const { data: sessionsWithFilter, error: filterError } = await supabase
        .from('sessions')
        .select('id, session_date, phase, player_id, injury_id, session_type, duration_minutes, rpe')
        .is('deleted_at', null)
        .order('session_date', { ascending: true })

    if (filterError && filterError.code === '42703') {
        // Column doesn't exist, query without filter
        const { data: sessionsWithoutFilter } = await supabase
            .from('sessions')
            .select('id, session_date, phase, player_id, injury_id, session_type, duration_minutes, rpe')
            .order('session_date', { ascending: true })
        sessions = sessionsWithoutFilter
    } else {
        sessions = sessionsWithFilter
    }

    return (
        <InjuriesPageClient
            injuries={injuries || []}
            treatments={treatments || []}
            sessions={sessions || []}
        />
    )
}
