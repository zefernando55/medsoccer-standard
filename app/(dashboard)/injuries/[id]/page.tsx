
import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import InjuryDetailClient from '@/components/InjuryDetailClient'

export default async function InjuryDetailPage(props: any) {
    const params = await props.params
    const { id } = params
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

    // Fetch injury with player info
    const { data: injury } = await supabase
        .from('injuries')
        .select(`
            *,
            player:players(id, name, number)
        `)
        .eq('id', id)
        .single()

    // Period for fetching sessions/treatments: From injury_date until now (or recovery)
    const startDate = injury.injury_date
    const endDate = injury.actual_recovery_date || new Date().toISOString()

    // Fetch ALL sessions of the player in this period (Readaptation + Prevention)
    let { data: sessions } = await supabase
        .from('sessions')
        .select(`
            *,
            staff:staff_id(first_name, last_name)
        `)
        .eq('player_id', injury.player_id)
        .gte('session_date', startDate)
        .lte('session_date', endDate)
        .order('session_date', { ascending: false })

    // Fetch ALL treatments of the player in this period
    let { data: treatments } = await supabase
        .from('treatments')
        .select(`
            *,
            staff:staff_id(first_name, last_name)
        `)
        .eq('player_id', injury.player_id)
        .gte('treatment_date', startDate)
        .lte('treatment_date', endDate)
        .order('treatment_date', { ascending: false })

    // Fetch GPS Data (External Load)
    const { data: externalLoad } = await supabase
        .from('external_load')
        .select('*')
        .eq('player_id', injury.player_id)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false })

    return (
        <InjuryDetailClient
            injury={injury}
            userRole={profile?.role || 'staff'}
            sessions={sessions || []}
            treatments={treatments || []}
            externalLoad={externalLoad || []}
        />
    )
}
