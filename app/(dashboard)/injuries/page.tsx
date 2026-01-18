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

    // Get sessions for phase coloring in calendar
    const { data: sessions } = await supabase
        .from('sessions')
        .select('id, session_date, phase, player_id, injury_id, session_type')
        .eq('session_type', 'readaptation') // Only readaptation sessions have phases
        .order('session_date', { ascending: true })

    return (
        <InjuriesPageClient
            injuries={injuries || []}
            treatments={treatments || []}
            sessions={sessions || []}
        />
    )
}
