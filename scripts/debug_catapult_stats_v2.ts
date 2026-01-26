
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function debugCatapult() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    const resAct = await fetch(`${catapultUrl}/activities?limit=20`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await resAct.json()

    // Try activity index 5
    const activityId = activities[5].id
    console.log(`Testing POST /stats for activity: ${activities[5].name} (${activityId})`)

    const res = await fetch(`${catapultUrl}/stats`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            filter: [{ name: "activity_id", comparison: "=", value: activityId }],
            group_by: ["athlete_id"],
            stats: ["total_distance", "velocity_max", "player_load"]
        })
    })
    console.log('Status:', res.status)
    const data = await res.json()
    console.log('Data count:', data.data?.length)
    if (data.data?.length > 0) {
        console.log('Sample data:', data.data[0])
    }
}

debugCatapult()
