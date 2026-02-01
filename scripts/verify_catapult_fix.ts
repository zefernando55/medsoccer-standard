
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function verifySync() {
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

    let actId = ''
    for (const a of activities) {
        if (a.id) {
            actId = a.id
            break
        }
    }

    if (!actId) {
        console.log('No activities found.')
        return
    }

    console.log(`Testing with Activity: ${actId}`)

    const statsBody = {
        filters: [{ name: 'activity_id', values: [actId], comparison: '=' }],
        group_by: ['athlete'],
        parameters: [
            'total_distance', 'distance_per_minute', 'velocity_max', 'player_load',
            'hs_distance', 'velocity_band4_distance', 'velocity_band5_distance', 'velocity_band6_distance',
            'hs_effort_count', 'acceleration_efforts', 'deceleration_efforts', 'high_metabolic_load_distance',
            'red_zone', 'running_imbalance', 'max_heart_rate', 'heart_rate_max_percent',
            // Custom IDs
            'f677e2a5-3476-11ef-8148-06e64249fcaf',
            'f679e0bc-3476-11ef-8148-06e64249fcaf',
            'f67f1fae-3476-11ef-8148-06e64249fcaf',
            'b28ff378-92e5-11e3-b9b6-22000af8166b',
            'b82534f6-8484-11e2-97f1-53b3868817d9',
            '8b6301f3-3e04-11ef-8148-06e64249fcaf',
            '0e645c24-c15e-4a2c-a2c1-20faec4c86e7',
            'fbccc77a-9d1e-4cff-aaf6-40735ae8c1ac'
        ]
    }

    const res = await fetch(`${baseUrl}/stats`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${api_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(statsBody)
    })

    const data = await res.json()
    const stat = data[0]

    const getVal = (slug: string, customId?: string) => {
        const v1 = stat[slug]
        const v2 = customId ? stat[customId] : undefined
        return v2 !== undefined && v2 !== 0 ? v2 : (v1 || 0)
    }

    console.log('--- SYNC VERIFICATION ---')
    console.log('Total Distance:', getVal('total_distance', 'b824fe6e-8484-11e2-97f1-53b3868817d9'))
    console.log('Dist/min:', getVal('distance_per_minute', 'b28ff378-92e5-11e3-b9b6-22000af8166b'))
    console.log('Player Load:', getVal('player_load', 'b82534f6-8484-11e2-97f1-53b3868817d9'))
    console.log('HSR Total:', getVal('hs_distance', 'f677e2a5-3476-11ef-8148-06e64249fcaf'))
    console.log('HSR Efforts:', getVal('hs_effort_count', 'f679e0bc-3476-11ef-8148-06e64249fcaf'))
    console.log('HMLD:', getVal('high_metabolic_load_distance', '8b6301f3-3e04-11ef-8148-06e64249fcaf'))
    console.log('Acc:', getVal('acceleration_efforts', 'fbccc77a-9d1e-4cff-aaf6-40735ae8c1ac'))
    console.log('Red Zone:', getVal('red_zone', 'f67f1fae-3476-11ef-8148-06e64249fcaf'))
}

verifySync()
