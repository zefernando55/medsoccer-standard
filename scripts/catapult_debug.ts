import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function test() {
    console.log('Fetching config...')
    const { data: config, error } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    if (error) { console.error('Error config:', error); return; }
    if (!config) { console.log('No config'); return; }

    const api_token = config.credentials.api_token
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    console.log('Fetching activities...')
    const activitiesRes = await fetch(`${catapultUrl}/activities?limit=1`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })

    const activities = await activitiesRes.json()
    console.log('Activity ID:', activities[0]?.id)

    const statsBodyAll = {
        filters: [{ name: 'activity_id', values: [activities[0].id], comparison: '=' }],
        group_by: ['athlete'],
        source: 'cached_stats'
    }

    console.log('Fetching stats...')
    const statsRes = await fetch(`${catapultUrl}/stats`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(statsBodyAll)
    })

    const athleteStats = await statsRes.json()
    if (!athleteStats || athleteStats.length === 0) {
        console.log('No stats returned')
        return
    }
    console.log('Values for percent:')
    const keys = Object.keys(athleteStats[0])

    keys.forEach(k => {
        const keyLower = k.toLowerCase()
        if (keyLower.includes('percent') || keyLower.includes('hr') || keyLower.includes('max') || keyLower.includes('heart') || keyLower.includes('%')) {
            console.log(`- ${k}:`, JSON.stringify(athleteStats[0][k]))
        }
    })
}
test()
