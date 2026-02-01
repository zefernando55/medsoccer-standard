
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function checkLucasEfforts() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`
    const lucasId = 'aaa56032-0088-4c2d-b751-40c79d6e6cc9'
    const activityId = 'b763c11e-6807-48f8-b2f7-9f5ec353ef64'

    const statsRes = await fetch(`${catapultUrl}/stats`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            filters: [
                { name: 'activity_id', values: [activityId], comparison: '=' },
                { name: 'athlete_id', values: [lucasId], comparison: '=' }
            ],
            group_by: ['athlete'],
            parameters: [
                'acceleration_efforts', 'deceleration_efforts', 'total_player_load', 'hmld_gen2', 'max_vel', 'meterage_per_minute'
            ],
            source: 'cached_stats'
        })
    })

    const stats = await statsRes.json()
    console.log(JSON.stringify(stats[0], null, 2))
}

checkLucasEfforts()
