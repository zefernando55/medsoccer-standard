
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function exploreStatsValues() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    // Get an activity with some data
    const activitiesRes = await fetch(`${catapultUrl}/activities?limit=5`, {
        headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
    })
    const activities = await activitiesRes.json()
    const activityId = activities[0].id

    // Get ALL parameter ids (slugs)
    const paramsRes = await fetch(`${catapultUrl}/parameters`, {
        headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
    })
    const allParams = await paramsRes.json()

    // Filter to a reasonable amount but include many candidates
    const candidates = allParams.filter((p: any) => {
        const n = p.name.toLowerCase()
        return n.includes('distance') || n.includes('speed') || n.includes('velocity') || n.includes('load') || n.includes('heart') || n.includes('accelerat') || n.includes('decelerat') || n.includes('effort') || n.includes('imbalance') || n.includes('red zone')
    }).map((p: any) => p.id)

    // Split into chunks of 20 to avoid over-requesting
    const chunks = []
    for (let i = 0; i < candidates.length; i += 20) {
        chunks.push(candidates.slice(i, i + 20))
    }

    console.log(`Checking ${candidates.length} candidate parameters in ${chunks.length} chunks for activity ${activityId}...`)

    for (const chunk of chunks) {
        const statsBody = {
            filters: [{ name: 'activity_id', values: [activityId], comparison: '=' }],
            group_by: ['athlete'],
            parameters: chunk,
            source: 'cached_stats'
        }

        const statsRes = await fetch(`${catapultUrl}/stats`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${api_token}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(statsBody)
        })

        if (statsRes.ok) {
            const data = await statsRes.json()
            if (data && data.length > 0) {
                const athlete = data[0]
                Object.entries(athlete).forEach(([k, v]) => {
                    if (v !== 0 && v !== null && v !== undefined && k !== 'athlete_id' && k !== 'athlete_name') {
                        console.log(`[FOUND VALUE] ${k}: ${v}`)
                    }
                })
            }
        }
    }
}

exploreStatsValues()
