
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function findTheRightActivity() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`
    const lucasId = 'aaa56032-0088-4c2d-b751-40c79d6e6cc9'

    const actRes = await fetch(`${catapultUrl}/activities?start_time=2026-01-27&limit=50`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await actRes.json()

    console.log(`Buscando entre ${activities.length} actividades...`)

    for (const activity of activities) {
        const dateStr = new Date(activity.start_time * 1000).toISOString().split('T')[0]
        if (dateStr !== '2026-01-28') continue

        const statsRes = await fetch(`${catapultUrl}/stats`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${api_token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                filters: [
                    { name: 'activity_id', values: [activity.id], comparison: '=' },
                    { name: 'athlete_id', values: [lucasId], comparison: '=' }
                ],
                group_by: ['athlete'],
                parameters: ['total_distance', 'max_vel', 'total_player_load'],
                source: 'cached_stats'
            })
        })

        const stats = await statsRes.json()
        if (stats.length > 0) {
            const s = stats[0]
            console.log(`Actividad: ${activity.name} | ID: ${activity.id} | Fecha: ${dateStr} | Distancia: ${s.total_distance} | Player Load: ${s.total_player_load}`)
            if (Math.abs(s.total_distance - 6500) < 500) {
                console.log('>>> ESTA PODRÍA SER LA CORRECTA <<<')
            }
        }
    }
}

findTheRightActivity()
