export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import HydrationClient from './HydrationClient'

export default async function HydrationPage() {
    const supabase = await createClient()

    const { data: logs } = await supabase
        .from('hydration_logs')
        .select('*, player:players(name)')
        .order('date', { ascending: false })

    const { data: players } = await supabase
        .from('players')
        .select('id, name')
        .is('deleted_at', null)
        .order('name')

    return (
        <HydrationClient
            initialLogs={logs || []}
            players={players || []}
        />
    )
}
