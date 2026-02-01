
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function compareLucas() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`
    const lucasId = 'aaa56032-0088-4c2d-b751-40c79d6e6cc9'

    // Jan 28, activity S 130
    const activityId = '3326fa3f-d213-4921-b469-3d27b60d282c'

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
            parameters: [],
            source: 'cached_stats'
        })
    })

    const stats = await statsRes.json()
    if (stats.length > 0) {
        const s = stats[0]
        console.log('--- COMPARANDO VALORES LUCAS ---')
        console.log('Distancia:', s.total_distance, '(Real: 6500)')
        console.log('Dist/min (meterage_per_minute):', s.meterage_per_minute, '(Real: 75.51)')
        console.log('Dist/min (distance_per_minute):', s.distance_per_minute, '(Real: 75.51)')
        console.log('Vmax (max_vel):', s.max_vel, '(Real: 30)')
        console.log('Vmax (velocity_max):', s.velocity_max, '(Real: 30)')
        console.log('Vmax (athlete_max_velocity):', s.athlete_max_velocity, '(Real: 30)')
        console.log('Player Load (total_player_load):', s.total_player_load, '(Real: 747.1)')
        console.log('Player Load (average_player_load_session):', s.average_player_load_session, '(Real: 747.1)')
        console.log('HMLD (hmld_gen2):', s.hmld_gen2, '(Real: 888)')
        console.log('HMLD (high_metabolic_load_distance):', s.high_metabolic_load_distance, '(Real: 888)')
        console.log('ACC (acceleration_efforts):', s.acceleration_efforts, '(Real: 29)')
        console.log('DEC (deceleration_efforts):', s.deceleration_efforts, '(Real: 28)')
        console.log('HSR Efforts (high_speed_efforts):', s.high_speed_efforts, '(Real: 8)')
        console.log('Imbalance (running_imbalance):', s.running_imbalance, '(Real: -2.1)')

        console.log('\n--- OTROS CANDIDATOS ---')
        console.log('explosive_efforts:', s.explosive_efforts)
        console.log('gen2_acceleration_band3plus_total_effort_count:', s.gen2_acceleration_band3plus_total_effort_count)
        console.log('gen2_deceleration_band3plus_total_effort_count:', s.gen2_deceleration_band3plus_total_effort_count)
    }
}

compareLucas()
