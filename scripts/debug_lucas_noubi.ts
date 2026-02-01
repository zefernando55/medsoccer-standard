
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function debugLucas() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`
    const lucasId = 'aaa56032-0088-4c2d-b751-40c79d6e6cc9'

    // Get activities for Jan 28
    const date = '2026-01-28'
    const actRes = await fetch(`${catapultUrl}/activities?start_time=${date}&limit=5`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await actRes.json()
    console.log(`Encontradas ${activities.length} actividades para el 28 de enero.`)

    for (const activity of activities) {
        console.log(`\n--- Actividad: ${activity.name} (${activity.id}) ---`)

        // Fetch ALL parameters for the specific athlete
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
                parameters: [], // Empty means "all default" or depends on API, let's try to get many
                source: 'cached_stats'
            })
        })

        const stats = await statsRes.json()
        if (stats.length > 0) {
            console.log('Resultados para Lucas Noubi:')
            console.log(JSON.stringify(stats[0], null, 2))
        } else {
            console.log('No se encontraron stats para Lucas en esta actividad.')
        }
    }
}

debugLucas()
