
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function debugSelectedIds() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    const actRes = await fetch(`${catapultUrl}/activities?limit=1`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await actRes.json()
    const act = activities[0]

    console.log(`Checking activity: ${act.name} (${act.id})`)

    const ids = [
        '34c3bcc4-3477-11ef-8148-06e64249fcaf', // Acc +3 Total
        '34c15f3c-3477-11ef-8148-06e64249fcaf', // Dec +3 Total
        'athlete_max_velocity'
    ]

    const statsBody = {
        filters: [{ name: 'activity_id', values: [act.id], comparison: '=' }],
        group_by: ['athlete'],
        parameters: ids
    }

    const res = await fetch(`${catapultUrl}/stats`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${api_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(statsBody)
    })

    const data = await res.json()
    if (data.length > 0) {
        const athlete = data[0]
        ids.forEach(id => {
            console.log(`${id}: ${athlete[id]}`)
        })
        // Also check if they are in the JSON under their standard names if Catapult maps them
        console.log('--- Standard Names ---')
        console.log(`total_distance: ${athlete.total_distance}`)
        console.log(`velocity_max: ${athlete.velocity_max}`)
    }
}

debugSelectedIds()
