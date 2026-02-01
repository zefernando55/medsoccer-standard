
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function testSlugs() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    // Get an activity
    const activitiesRes = await fetch(`${catapultUrl}/activities?limit=1`, {
        headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
    })
    const activities = await activitiesRes.json()
    if (!activities.length) return
    const activityId = activities[0].id

    const testSlugs = [
        'total_distance', 'distance_per_minute', 'velocity_max', 'player_load',
        'hs_distance', 'velocity_band4_distance', 'velocity_band5_distance', 'velocity_band6_distance',
        'hs_effort_count', 'velocity_band4_effort_count',
        'high_metabolic_load_distance', 'acceleration_efforts', 'deceleration_efforts',
        'red_zone', 'max_heart_rate', 'heart_rate_max_percent', 'running_imbalance'
    ]

    const statsBody = {
        filters: [{ name: 'activity_id', values: [activityId], comparison: '=' }],
        group_by: ['athlete'],
        parameters: testSlugs,
        source: 'cached_stats'
    }

    console.log(`Testing slugs for activity ${activityId}...`)
    const statsRes = await fetch(`${catapultUrl}/stats`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        },
        body: JSON.stringify(statsBody)
    })

    console.log('Status:', statsRes.status)
    const data = await statsRes.json()
    if (data && data.length > 0) {
        console.log('Returned sample keys:', Object.keys(data[0]))
        console.log('Sample Data:', JSON.stringify(data[0], null, 2))
    } else {
        console.log('No data or error:', data)
    }
}

testSlugs()
