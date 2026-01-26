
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
    const athlete = athletes[0]
    const activityAthleteId = athlete.activity_athlete_id

    console.log(`Fetching stats (GET) for activity ${activityId} and activity_athlete_id ${activityAthleteId}...`)
    const statsRes = await fetch(`${catapultUrl}/activities/${activityId}/athletes/${activityAthleteId}/stats`, {
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Accept': 'application/json'
        }
    })
    console.log('Status:', statsRes.status)
    const stats = await statsRes.json()
    console.log('Stats:', JSON.stringify(stats, null, 2))
}

exploreCatapult()
