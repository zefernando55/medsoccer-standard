
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncCatapult() {
    try {
        console.log('🚀 Iniciando Sincronización DEFINITIVA de Catapult...')

        // 1. Configuración
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .single()

        if (!config || !config.credentials) return
        const token = config.credentials.api_token
        const baseUrl = `https://connect-eu.catapultsports.com/api/v6`

        // 2. Mapeos
        const { data: mappings } = await supabase
            .from('player_external_mapping')
            .select('player_id, external_id')
            .eq('platform_name', 'catapult')

        if (!mappings || mappings.length === 0) {
            console.log('⚠️ No hay mapeos de Catapult. Ejecuta auto_map_catapult.ts primero.')
            return
        }

        const playerMap = new Map(mappings.map(m => [m.external_id, m.player_id]))

        // 3. Obtener Actividades (Semanas recientes)
        const syncFrom = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] // Últimos 30 días
        console.log(`📡 Buscando actividades desde ${syncFrom}...`)

        const activitiesRes = await fetch(`${baseUrl}/activities?start_time=${syncFrom}&limit=100`, {
            headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' }
        })

        if (!activitiesRes.ok) {
            console.error('Error fetching activities:', activitiesRes.status)
            return
        }

        const activities = await activitiesRes.json() as any[]
        console.log(`✅ Encontradas ${activities.length} actividades.`)

        let totalSaved = 0

        // 4. Procesar Stats por Actividad
        for (const activity of activities) {
            console.log(`\n📊 Procesando: ${activity.name} (${new Date(activity.start_time * 1000).toLocaleDateString()})`)

            const statsBody = {
                filters: [{ name: 'activity_id', values: [activity.id], comparison: '=' }],
                group_by: ['athlete'],
                parameters: [
                    'total_distance', 'heart_rate_max_percent',
                    'athlete_max_velocity', 'max_velocity', 'velocity_max',
                    'b82539ce-8484-11e2-97f1-53b3868817d9', // Maximum Velocity (VMAX)
                    'b28ff378-92e5-11e3-b9b6-22000af8166b', // Meterage Per Minute (Dist/min)
                    'f677e2a5-3476-11ef-8148-06e64249fcaf', // HSR Distance Custom
                    '0e645c24-c15e-4a2c-a2c1-20faec4c86e7', // Hsr21-24 B4 TtDist
                    'a375d4f1-02a9-4eef-852b-535c026dc5e1', // Sp24-28 B5 TtDist
                    '6d82ed8c-fae1-48d3-b0b0-d2662799dd62', // Distancia+28 km/h
                    'f679e0bc-3476-11ef-8148-06e64249fcaf', // HSR Efforts Custom
                    '8b6301f3-3e04-11ef-8148-06e64249fcaf', // HMLD (Gen 2)
                    '34c3bcc4-3477-11ef-8148-06e64249fcaf', // Acc +3 Total
                    '34c15f3c-3477-11ef-8148-06e64249fcaf', // Dec +3 Total
                    'gen2_acceleration_band3plus_total_effort_count',
                    'gen2_deceleration_band3plus_total_effort_count',
                    'f67f1fae-3476-11ef-8148-06e64249fcaf', // Red Zone
                    'b8253b86-8484-11e2-97f1-53b3868817d9', // Max HR
                    '350e0f6f-3477-11ef-8148-06e64249fcaf'  // Running Imbalance
                ],
                source: 'cached_stats'
            }

            try {
                const statsRes = await fetch(`${baseUrl}/stats`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(statsBody)
                })

                if (statsRes.ok) {
                    const statsData = await statsRes.json()
                    const athleteStats = statsData || []

                    const athleteRecords = athleteStats.map((stat: any) => {
                        const internalPlayerId = playerMap.get(stat.athlete_id)
                        if (!internalPlayerId) return null

                        // Helper para intentar múltiples nombres de métricas
                        const getVal = (candidates: string[]) => {
                            for (const key of candidates) {
                                if (stat[key] !== undefined && stat[key] !== null && stat[key] !== 0) {
                                    return stat[key]
                                }
                            }
                            return 0
                        }

                        // Formatear hora de inicio
                        const startTime = new Date(activity.start_time * 1000).toLocaleTimeString('es-ES', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                            hour12: false
                        })

                        return {
                            player_id: internalPlayerId,
                            date: new Date(activity.start_time * 1000).toISOString().split('T')[0],
                            start_time: startTime,
                            session_type: activity.name.toLowerCase().includes('partido') ? 'match' : 'training',

                            // Core
                            total_distance: stat.total_distance || 0,
                            max_speed: getVal(['b82539ce-8484-11e2-97f1-53b3868817d9', 'athlete_max_velocity', 'max_velocity']),
                            player_load: stat.player_load || 0,
                            total_distance_min: getVal(['b28ff378-92e5-11e3-b9b6-22000af8166b', 'distance_per_minute']),

                            // Advanced
                            hsr_total: getVal(['f677e2a5-3476-11ef-8148-06e64249fcaf', 'hs_distance']),
                            hsr_21_24: getVal(['0e645c24-c15e-4a2c-a2c1-20faec4c86e7', 'velocity_band4_total_distance']),
                            hsr_24_28: getVal(['a375d4f1-02a9-4eef-852b-535c026dc5e1', 'velocity_band5_total_distance']),
                            hsr_plus_28: getVal(['6d82ed8c-fae1-48d3-b0b0-d2662799dd62', 'velocity_band6_total_distance']),
                            hsr_efforts: getVal(['f679e0bc-3476-11ef-8148-06e64249fcaf', 'hs_effort_count']),

                            accelerations: getVal(['34c3bcc4-3477-11ef-8148-06e64249fcaf', 'gen2_acceleration_band3plus_total_effort_count']),
                            decelerations: getVal(['34c15f3c-3477-11ef-8148-06e64249fcaf', 'gen2_deceleration_band3plus_total_effort_count']),
                            hmld: getVal(['8b6301f3-3e04-11ef-8148-06e64249fcaf', 'high_metabolic_load_distance']),

                            red_zone: getVal(['f67f1fae-3476-11ef-8148-06e64249fcaf', 'red_zone']),
                            running_imbalance: getVal(['350e0f6f-3477-11ef-8148-06e64249fcaf', 'running_imbalance']),
                            hr_max: getVal(['b8253b86-8484-11e2-97f1-53b3868817d9', 'max_heart_rate']),
                            hr_max_percent: stat.heart_rate_max_percent || 0,

                            updated_at: new Date().toISOString()
                        }
                    }).filter(Boolean)

                    // Deduplicación contra la BASE DE DATOS antes de Upsert
                    const { data: existingSessions } = await supabase
                        .from('external_load')
                        .select('player_id, date, total_distance, start_time')
                        .in('player_id', athleteRecords.map(e => e.player_id))
                        .in('date', athleteRecords.map(e => e.date))

                    const finalRecords = athleteRecords.map((entry: any) => {
                        if (!existingSessions) return entry;
                        const existing = existingSessions.find(prev =>
                            prev.player_id === entry.player_id &&
                            prev.date === entry.date &&
                            (
                                Math.abs(Number(prev.total_distance) - Number(entry.total_distance)) < 5 ||
                                (prev.start_time && entry.start_time && prev.start_time.substring(0, 5) === entry.start_time.substring(0, 5))
                            )
                        );
                        if (existing) {
                            // Cambiamos el start_time del nuevo para que coincida con el de la DB y el upsert lo actualice
                            entry.start_time = existing.start_time;
                        }
                        return entry;
                    });

                    if (finalRecords.length > 0) {
                        const { error } = await supabase.from('external_load').upsert(finalRecords, {
                            onConflict: 'player_id, date, start_time'
                        })
                        if (!error) {
                            totalSaved += finalRecords.length
                            console.log(`   ✅ Procesados/Actualizados ${finalRecords.length} registros.`)
                        } else {
                            console.error(`   ❌ Error Supabase:`, error.message)
                        }
                    } else {
                        console.log(`   ℹ️ No hay atletas mapeados en esta sesión.`)
                    }
                } else {
                    console.error(`   ❌ Error API Stats [${statsRes.status}]`)
                }
            } catch (err: any) {
                console.error(`   ❌ Error fetch:`, err.message)
            }
        }

        console.log(`\n✨ Sincronización Catapult Finalizada. Registros actualizados: ${totalSaved}`)

        // Actualizar last_sync_at
        await supabase.from('integrations_config').update({ last_sync_at: new Date().toISOString() }).eq('platform', 'catapult')

    } catch (e: any) {
        console.error('Error Crítico:', e.message)
    }
}

syncCatapult()
