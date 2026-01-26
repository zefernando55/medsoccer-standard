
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
                parameters: ['total_distance', 'velocity_max', 'player_load', 'distance_per_minute'],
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

                        return {
                            player_id: internalPlayerId,
                            date: new Date(activity.start_time * 1000).toISOString().split('T')[0],
                            session_type: activity.name.toLowerCase().includes('partido') ? 'match' : 'training',
                            total_distance: stat.total_distance || 0,
                            max_speed: stat.velocity_max || 0,
                            player_load: stat.player_load || 0,
                            total_distance_min: stat.distance_per_minute || 0,
                            updated_at: new Date().toISOString()
                        }
                    }).filter(Boolean)

                    if (athleteRecords.length > 0) {
                        const { error } = await supabase.from('external_load').upsert(athleteRecords, {
                            onConflict: 'player_id, date, session_type'
                        })
                        if (!error) {
                            totalSaved += athleteRecords.length
                            console.log(`   ✅ Guardados ${athleteRecords.length} registros.`)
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
