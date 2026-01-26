
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function exploreCatapult() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    if (!config) return

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=2025-07-09&limit=1`, {
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Accept': 'application/json'
        }
    })
    const activities = await activitiesRes.json()
    const activityId = activities[0].id

    const athletesRes = await fetch(`${catapultUrl}/activities/${activityId}/athletes`, {
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Accept': 'application/json'
        }
    })
    const athletes = await athletesRes.json()
    const athleteId = athletes[0].id

    // Try multiple stat IDs
    const statIds = [
        'total_distance',
        'velocity_max',
        'player_load',
        'total_player_load',
        'distance_per_minute',
        'max_velocity',
        'acceleration_count_low',
        'acceleration_count_medium',
        'acceleration_count_high',
        'deceleration_count_low',
        'deceleration_count_medium',
        'deceleration_count_high'
    ]

    console.log(`Fetching stats (GET) with stat_ids...`)
    const statsRes = await fetch(`${catapultUrl}/activities/${activityId}/athletes/${athleteId}/stats?stat_ids=${statIds.join(',')}`, {
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Accept': 'application/json'
        }
    })
    const stats = await statsRes.json()
    console.log('Stats:', JSON.stringify(stats, null, 2))
}

exploreCatapult()
