
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

// Mapping from Catapult API keys to Medsoccer DB columns
const CATAPULT_MAPPING = {
    "total_distance": "total_distance",
    "max_vel": "max_speed",
    "total_player_load": "player_load",
    "field_time": "field_time", // Helper to calculate dist/min
    "max_heart_rate": "hr_max",
    "hmld_gen2": "hmld",
    "running_strike_weighted_imbalance": "running_imbalance",

    // HSR Bands (Assuming Band 5=21-24, 6=24-28, 7+8=>28)
    "velocity_band5_total_distance": "hsr_21_24",
    "velocity_band6_total_distance": "hsr_24_28",
    "velocity_band7_total_distance": "hsr_28_low", // Temp storage
    "velocity_band8_total_distance": "hsr_28_high", // Temp storage

    // Efforts
    "ima_band3_accel_count": "accel_ima",
    "ima_band3_decel_count": "decel_ima",
    "gen2_acceleration_band3_total_effort_count": "accel_gen2",
    "gen2_deceleration_band3_total_effort_count": "decel_gen2",
    "velocity_band5_total_effort_count": "hsr_efforts"
}

async function syncCatapultFull() {
    try {
        console.log('🚀 Iniciando Sincronización PROFUNDA de Catapult...')

        const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'catapult').single()
        if (!config) return
        const token = config.credentials.api_token
        const baseUrl = `https://connect-eu.catapultsports.com/api/v6`

        const { data: mappings } = await supabase.from('player_external_mapping').select('*').eq('platform_name', 'catapult')
        const playerMap = new Map(mappings?.map(m => [m.external_id, m.player_id]))

        // Sincronizar desde el 1 de enero de 2024
        const syncFrom = '2024-01-01'
        console.log(`📡 Buscando actividades desde ${syncFrom}...`)

        const activitiesRes = await fetch(`${baseUrl}/activities?start_time=${syncFrom}&limit=500`, {
            headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' }
        })
        const activities = await activitiesRes.json() as any[]
        console.log(`✅ Encontradas ${activities.length} actividades.`)

        let totalSaved = 0

        for (const activity of activities) {
            console.log(`\n📊 Actividad: ${activity.name} (${new Date(activity.start_time * 1000).toLocaleDateString()})`)

            const statsBody = {
                filters: [{ name: 'activity_id', values: [activity.id], comparison: '=' }],
                group_by: ['athlete'],
                parameters: Object.keys(CATAPULT_MAPPING),
                source: 'cached_stats'
            }

            const statsRes = await fetch(`${baseUrl}/stats`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(statsBody)
            })

            if (statsRes.ok) {
                const athleteStats = await statsRes.json()

                const records = athleteStats.map((stat: any) => {
                    const internalPlayerId = playerMap.get(stat.athlete_id)
                    if (!internalPlayerId) return null

                    // Calculations
                    const hsr21_24 = stat.velocity_band5_total_distance || 0
                    const hsr24_28 = stat.velocity_band6_total_distance || 0
                    const hsr_plus_28 = (stat.velocity_band7_total_distance || 0) + (stat.velocity_band8_total_distance || 0)
                    const hsr_total = hsr21_24 + hsr24_28 + hsr_plus_28

                    const dist_min = stat.field_time > 0 ? (stat.total_distance / (stat.field_time / 60)) : 0

                    return {
                        player_id: internalPlayerId,
                        date: new Date(activity.start_time * 1000).toISOString().split('T')[0],
                        session_type: (activity.name.toLowerCase().includes('partido') ||
                            activity.name.toLowerCase().includes(' vs ') ||
                            activity.name.match(/\b[j][0-9]+\b/i)) ? 'match' : 'training',

                        total_distance: stat.total_distance || 0,
                        total_distance_min: dist_min,
                        max_speed: stat.max_vel || 0,
                        player_load: stat.total_player_load || 0,

                        hsr_21_24: hsr21_24,
                        hsr_24_28: hsr24_28,
                        hsr_plus_28: hsr_plus_28,
                        hsr_total: hsr_total,
                        hsr_efforts: stat.velocity_band5_total_effort_count || 0,

                        accelerations: stat.ima_band3_accel_count || stat.gen2_acceleration_band3_total_effort_count || stat.acceleration_band3_total_effort_count || 0,
                        decelerations: stat.ima_band3_decel_count || stat.gen2_deceleration_band3_total_effort_count || stat.deceleration_band3_total_effort_count || 0,

                        hmld: stat.hmld_gen2 || 0,
                        hr_max: stat.max_heart_rate || 0,
                        running_imbalance: stat.running_strike_weighted_imbalance || 0,

                        updated_at: new Date().toISOString()
                    }
                }).filter(Boolean)

                if (records.length > 0) {
                    const { error } = await supabase.from('external_load').upsert(records, {
                        onConflict: 'player_id, date, session_type'
                    })
                    if (!error) {
                        totalSaved += records.length
                        console.log(`   ✅ Guardados ${records.length} atletas.`)
                    } else {
                        console.error('   ❌ Supabase Error:', error.message)
                    }
                }
            }
        }

        console.log(`\n✨ Sincronización Catapult Finalizada. Registros: ${totalSaved}`)

    } catch (e: any) {
        console.error('Error Crítico:', e.message)
    }
}

syncCatapultFull()
