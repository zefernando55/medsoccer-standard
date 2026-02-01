
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function listAllKeys() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6/activities?limit=3`
    const actRes = await fetch(catapultUrl, { headers: { 'Authorization': `Bearer ${api_token}` } })
    const activities = await actRes.json()
    const act = activities[0]

    const statsRes = await fetch(`https://connect-eu.catapultsports.com/api/v6/stats`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${api_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            filters: [{ name: 'activity_id', values: [act.id], comparison: '=' }],
            group_by: ['athlete'],
            parameters: [], // Empty for all? No, Catapult needs specific params or it returns default set.
            source: 'cached_stats'
        })
    })

    const data = await statsRes.json()
    if (data.length > 0) {
        console.log(Object.keys(data[0]).join('\n'))
    }
}

listAllKeys()
