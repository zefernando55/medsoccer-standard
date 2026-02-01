
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function findMatchData() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    const actRes = await fetch(`${catapultUrl}/activities?limit=100`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await actRes.json()
    const match = activities.find((a: any) => a.name.startsWith('J') || a.name.toLowerCase().includes('partido'))

    if (!match) return

    const paramsRes = await fetch(`${catapultUrl}/parameters`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const params = await paramsRes.json()

    const statsBody = {
        filters: [{ name: 'activity_id', values: [match.id], comparison: '=' }],
        group_by: ['athlete'],
        parameters: params.map((p: any) => p.id),
        source: 'cached_stats'
    }

    const res = await fetch(`${catapultUrl}/stats`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${api_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(statsBody)
    })

    const data = await res.json()
    if (data.length > 0) {
        const athlete = data[0]
        Object.entries(athlete).forEach(([k, v]) => {
            if (typeof v === 'number' && v > 0) {
                console.log(`[KEY] ${k}: ${v}`)
            }
        })
    }
}

findMatchData()
