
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

    console.log('Fetching athletes...')
    const athletesRes = await fetch(`${catapultUrl}/athletes`, {
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Accept': 'application/json'
        }
    })
    const athletes = await athletesRes.json()
    console.log('Athletes Example:', athletes[0])

    console.log('Fetching activities since 2025-07-09...')
    const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=2025-07-09&limit=5`, {
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Accept': 'application/json'
        }
    })
    const activities = await activitiesRes.json()
    console.log('Activities Example:', activities[0])

    if (activities.length > 0 && athletes.length > 0) {
        const activityId = activities[0].id
        const athleteId = athletes[0].id
        console.log(`Fetching stats for activity ${activityId} and athlete ${athleteId}...`)

        // Try to fetch available stats for this activity
        const statsRes = await fetch(`${catapultUrl}/activities/${activityId}/athletes/${athleteId}/stats`, {
            headers: {
                'Authorization': `Bearer ${api_token}`,
                'Accept': 'application/json'
            }
        })
        const stats = await statsRes.json()
        console.log('Stats example:', JSON.stringify(stats, null, 2))
    }
}

exploreCatapult()
