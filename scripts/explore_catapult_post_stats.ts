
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

    const res = await fetch(`${catapultUrl}/activities?limit=1`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await res.json()
    const activityId = activities[0].id

    console.log(`Trying POST /stats for activity ${activityId}...`)
    const statsRes = await fetch(`${catapultUrl}/stats`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            filter: [
                {
                    name: "activity_id",
                    comparison: "=",
                    value: activityId
                }
            ],
            group_by: ["athlete_id"],
            stats: [
                "total_distance",
                "velocity_max",
                "player_load"
            ]
        })
    })

    console.log('Status:', statsRes.status)
    const stats = await statsRes.json()
    console.log('Stats:', JSON.stringify(stats, null, 2))
}

exploreCatapult()
