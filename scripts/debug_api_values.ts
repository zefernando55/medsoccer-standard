
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function debugExactStats() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    // Get a recent activity
    const actRes = await fetch(`${catapultUrl}/activities?limit=1`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await actRes.json()
    const activity = activities[0]
    console.log(`Analizando actividad: ${activity.name} (${activity.id})`)

    // Ask for EVERYTHING we can
    const statsRes = await fetch(`${catapultUrl}/stats`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            filters: [{ name: 'activity_id', values: [activity.id], comparison: '=' }],
            group_by: ['athlete'],
            parameters: [
                'total_distance', 'max_velocity', 'acceleration_efforts', 'deceleration_efforts',
                'hs_distance', 'hs_effort_count', 'high_metabolic_load_distance',
                'velocity_band4_total_distance', 'velocity_band5_total_distance', 'velocity_band6_total_distance',
                'gen2_acceleration_band3plus_total_effort_count', 'gen2_deceleration_band3plus_total_effort_count'
            ],
            source: 'cached_stats'
        })
    })

    const stats = await statsRes.json()
    if (stats.length > 0) {
        console.log('--- DATOS DEL PRIMER ATLETA ---')
        console.log(JSON.stringify(stats[0], null, 2))
    }
}

debugExactStats()
