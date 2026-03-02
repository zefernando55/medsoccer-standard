import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

const ARNAU_CATAPULT_ID = 'e7f6baac-b114-4cb0-a09b-41dc427d3e00'
const ARNAU_PLAYER_ID = 'c7d98af3-5471-44c8-a8ab-282ad92cdc72'

async function syncArnau() {
    console.log('🏥 Sync SOLO Arnau Comas en Catapult\n')

    // Config
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    if (!config) { console.error('No config'); return }

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`
    const userMappings = config.mappings || {}

    // Actividades últimos 30 días
    const syncFrom = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    console.log(`📅 Buscando actividades desde ${syncFrom}...`)

    const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${syncFrom}&limit=50`, {
        headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
    })

    if (!activitiesRes.ok) { console.error('Error fetch activities:', activitiesRes.status); return }
    const activities = await activitiesRes.json() as any[]
    console.log(`✅ ${activities.length} actividades\n`)

    let saved = 0

    for (let i = 0; i < activities.length; i++) {
        const activity = activities[i]
        const dateObj = new Date(activity.start_time * 1000)
        const activityDate = dateObj.toISOString().split('T')[0]

        process.stdout.write(`[${i + 1}/${activities.length}] ${activity.name} (${activityDate})... `)

        try {
            const statsRes = await fetch(`${catapultUrl}/stats`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${api_token}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    filters: [{ name: 'activity_id', values: [activity.id], comparison: '=' }],
                    group_by: ['athlete'],
                    parameters: [
                        'total_distance', 'max_vel', 'velocity_max', 'athlete_max_velocity',
                        'total_player_load', 'player_load', 'meterage_per_minute', 'distance_per_minute',
                        'hmld_gen2', 'high_metabolic_load_distance',
                        'hs_distance', 'total_hsr_distance',
                        'velocity_band4_total_distance', 'velocity_band5_total_distance', 'velocity_band6_total_distance',
                        'high_speed_efforts', 'sprint_efforts', 'hs_effort_count',
                        'gen2_acceleration_band7plus_total_effort_count', 'gen2_acceleration_band2plus_total_effort_count',
                        'heart_rate_max_percent', 'running_imbalance'
                    ],
                    source: 'cached_stats'
                }),
                signal: AbortSignal.timeout(60000)
            })

            if (!statsRes.ok) {
                console.log(`❌ API ${statsRes.status}`)
                continue
            }

            const athleteStats = await statsRes.json() as any[]
            const arnauStat = athleteStats.find((s: any) => s.athlete_id === ARNAU_CATAPULT_ID)

            if (!arnauStat) {
                console.log('⏭️  Sin datos de Arnau')
                continue
            }

            const startTime = [
                dateObj.getHours().toString().padStart(2, '0'),
                dateObj.getMinutes().toString().padStart(2, '0'),
                dateObj.getSeconds().toString().padStart(2, '0')
            ].join(':')

            const getVal = (keys: string[]) => {
                for (const k of keys) {
                    if (arnauStat[k] !== undefined && arnauStat[k] !== null && arnauStat[k] !== 0) {
                        return Number(arnauStat[k])
                    }
                }
                return 0
            }

            const v4 = getVal(['velocity_band4_total_distance'])
            const v5 = getVal(['velocity_band5_total_distance'])
            const v6 = getVal(['velocity_band6_total_distance'])
            let hsrTotal = getVal(['hs_distance', 'total_hsr_distance'])
            if (hsrTotal === 0 && (v4 > 0 || v5 > 0 || v6 > 0)) hsrTotal = v4 + v5 + v6

            const dayCode = activity.day_code || activity.daycode || ''
            const tags = activity.tags || []
            const isMatch = activity.name?.toLowerCase().includes('partido') ||
                activity.name?.toLowerCase().includes('match') ||
                String(dayCode).toUpperCase() === 'MD'

            const entry = {
                player_id: ARNAU_PLAYER_ID,
                date: activityDate,
                start_time: startTime,
                session_type: isMatch ? 'match' : 'training',
                session_label: String(dayCode).trim() || '',
                catapult_tags: tags,
                total_distance: getVal(['total_distance']),
                max_speed: getVal(['max_vel', 'velocity_max', 'athlete_max_velocity']),
                player_load: getVal(['total_player_load', 'player_load']),
                total_distance_min: getVal(['meterage_per_minute', 'distance_per_minute']),
                hsr_total: hsrTotal,
                hsr_21_24: v4,
                hsr_24_28: v5,
                hsr_plus_28: v6,
                hsr_efforts: getVal(['high_speed_efforts', 'sprint_efforts', 'hs_effort_count']),
                accelerations: getVal(['gen2_acceleration_band7plus_total_effort_count']),
                decelerations: getVal(['gen2_acceleration_band2plus_total_effort_count']),
                hmld: getVal(['hmld_gen2', 'high_metabolic_load_distance']),
                hr_max_percent: getVal(['heart_rate_max_percent']),
                running_imbalance: getVal(['running_imbalance']),
                organization_id: config.organization_id,
                updated_at: new Date().toISOString()
            }

            const { error } = await supabase.from('external_load').upsert(entry, {
                onConflict: 'player_id, date, start_time'
            })

            if (error) {
                console.log(`❌ DB: ${error.message}`)
            } else {
                console.log(`✅ dist=${Math.round(entry.total_distance)}m, speed=${entry.max_speed.toFixed(1)}`)
                saved++
            }
        } catch (err: any) {
            if (err.name === 'TimeoutError') {
                console.log('⏱️ Timeout')
            } else {
                console.log(`❌ ${err.message}`)
            }
        }

        // Pausa de 1s entre requests
        await new Promise(r => setTimeout(r, 1000))
    }

    console.log(`\n📊 RESULTADO: ${saved} sesiones guardadas para Arnau Comas`)
}

syncArnau()
