
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function debugLucasJan28() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`
    const lucasId = 'aaa56032-0088-4c2d-b751-40c79d6e6cc9'

    // Fetch activities for Jan 28
    const actRes = await fetch(`${catapultUrl}/activities?start_time=2026-01-28&limit=20`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    const activities = await actRes.json()

    // Find the one that matches Jan 28
    const jan28Acts = activities.filter((a: any) => new Date(a.start_time * 1000).toISOString().startsWith('2026-01-28'))
    console.log(`Encontradas ${jan28Acts.length} actividades para el 28 de enero.`)

    for (const activity of jan28Acts) {
        console.log(`\nActividad: ${activity.name} (${activity.id})`)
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
                parameters: [], // Requesting default + hoping for the rest
                source: 'cached_stats'
            })
        })

        const stats = await statsRes.json()
        if (stats.length > 0) {
            const s = stats[0]
            console.log('--- STATS LUCAS ---')
            // Print only keys that might be relevant to find the matches
            const targets = {
                dist_min: 75.51,
                vmax: 30,
                pload: 747.1,
                hmld: 888,
                acc: 29,
                dec: 28,
                hsr_eff: 8,
                imb: -2.1
            }

            for (const [key, val] of Object.entries(s)) {
                const numVal = Number(val)
                if (!isNaN(numVal)) {
                    // Check if close to any target
                    for (const [tName, tVal] of Object.entries(targets)) {
                        if (Math.abs(numVal - tVal) < 1.0) {
                            console.log(`MATCH FOUND? Key: ${key} | Value: ${val} | Target: ${tName} (${tVal})`)
                        }
                    }
                }
            }
            // Also print some basic ones
            console.log('Total Distance:', s.total_distance)
            console.log('Player Load:', s.player_load)
            console.log('HMLD:', s.high_metabolic_load_distance)
        }
    }
}

debugLucasJan28()
