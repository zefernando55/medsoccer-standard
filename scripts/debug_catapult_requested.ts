
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function debug() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const baseUrl = `https://connect-eu.catapultsports.com/api/v6`

    const actRes = await fetch(`${baseUrl}/activities?limit=3`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await actRes.json()

    for (const act of activities) {
        console.log(`\n--- Activity: ${act.name} (${act.id}) ---`)
        const statsBody = {
            filters: [{ name: 'activity_id', values: [act.id], comparison: '=' }],
            group_by: ['athlete'],
            parameters: [
                'total_distance', 'distance_per_minute', 'velocity_max', 'player_load',
                'hs_distance', 'velocity_band4_distance', 'velocity_band5_distance', 'velocity_band6_distance',
                'hs_effort_count', 'acceleration_efforts', 'deceleration_efforts', 'high_metabolic_load_distance',
                'red_zone', 'running_imbalance', 'max_heart_rate', 'heart_rate_max_percent'
            ]
            // source: 'cached_stats' removed
        }

        const statsRes = await fetch(`${baseUrl}/stats`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${api_token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(statsBody)
        })

        if (statsRes.ok) {
            const data = await statsRes.json()
            if (data.length > 0) {
                console.log('Stats for first athlete:', JSON.stringify(data[0], null, 2))
            } else {
                console.log('No stats found for this activity.')
            }
        } else {
            console.log('Error fetching stats:', statsRes.status)
        }
    }
}

debug()
