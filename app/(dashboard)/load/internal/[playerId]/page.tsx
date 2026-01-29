import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import InternalLoadDashboardClient from '@/components/load/InternalLoadDashboardClient'

export const dynamic = 'force-dynamic'

export default async function InternalLoadDashboardPage(props: { params: Promise<{ playerId: string }> }) {
    const params = await props.params
    const { playerId } = params
    const supabase = await createClient()

    // 1. Get Player Info
    const { data: player, error: playerError } = await supabase
        .from('players')
        .select('*')
        .eq('id', playerId)
        .single()

    if (playerError || !player) {
        redirect('/load')
    }

    // 2. Get RPE Logs (Last 90 days for full context)
    // We need enough historical data to calculate chronic load (28-day window) properly
    // so getting 90 days allows for ~60 days of visible chart history with accurate chronic load.
    const ninetyDaysAgo = new Date()
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

    const { data: rpeLogs } = await supabase
        .from('rpe_logs')
        .select('*')
        .eq('player_id', playerId)
        .gte('created_at', ninetyDaysAgo.toISOString())
        .order('created_at', { ascending: true })

    // 3. Get Wellness Logs (Last 90 days)
    const { data: wellnessLogs } = await supabase
        .from('wellness_logs')
        .select('*')
        .eq('player_id', playerId)
        .gte('log_date', ninetyDaysAgo.toISOString())
        .order('log_date', { ascending: true })

    return (
        <InternalLoadDashboardClient
            player={player}
            rpeLogs={rpeLogs || []}
            wellnessLogs={wellnessLogs || []}
        />
    )
}
