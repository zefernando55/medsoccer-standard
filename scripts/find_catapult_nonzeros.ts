
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function findNonZeros() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const baseUrl = `https://connect-eu.catapultsports.com/api/v6`

    const actRes = await fetch(`${baseUrl}/activities?limit=10`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await actRes.json()

    const paramsRes = await fetch(`${baseUrl}/parameters`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const params = await paramsRes.json()

    for (const act of activities) {
        console.log(`\nChecking activity ${act.name}...`)

        const statsBody = {
            filters: [{ name: 'activity_id', values: [act.id], comparison: '=' }],
            group_by: ['athlete'],
            parameters: params.map((p: any) => p.id),
            source: 'cached_stats'
        }

        const res = await fetch(`${baseUrl}/stats`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${api_token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(statsBody)
        })

        if (!res.ok) continue
        const data = await res.json()
        if (data.length === 0) continue

        const athlete = data[0]
        Object.entries(athlete).forEach(([k, v]) => {
            if (typeof v === 'number' && v > 0) {
                const paramName = params.find((p: any) => p.id === k)?.name || k
                if (paramName.toLowerCase().includes('dist') ||
                    paramName.toLowerCase().includes('speed') ||
                    paramName.toLowerCase().includes('max') ||
                    paramName.toLowerCase().includes('load') ||
                    paramName.toLowerCase().includes('hsr') ||
                    paramName.toLowerCase().includes('accel') ||
                    paramName.toLowerCase().includes('decel')) {
                    console.log(`[NON-ZERO] ${paramName} | ${k}: ${v}`)
                }
            }
        })
        break // Just one for now
    }
}

findNonZeros()
