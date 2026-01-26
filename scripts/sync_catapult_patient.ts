
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

// Timeout de 2 minutos para cada petición
const TIMEOUT_MS = 120000

async function fetchWithTimeout(url: string, options: any, timeoutMs: number) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)

    try {
        const response = await fetch(url, { ...options, signal: controller.signal })
        clearTimeout(timeout)
        return response
    } catch (error: any) {
        clearTimeout(timeout)
        if (error.name === 'AbortError') {
            throw new Error('Request timeout')
        }
        throw error
    }
}

async function syncCatapultPatient() {
    try {
        console.log('🏥 Sincronización PACIENTE de Catapult')
        console.log('⏱️  Timeout por petición: 2 minutos')
        console.log('📊 Procesando 1 actividad a la vez con pausa de 3 segundos\n')

        // 1. Configuración
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .single()

        const { api_token } = config.credentials
        const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

        // 2. Mapeo de jugadores
        const { data: mappings } = await supabase
            .from('player_external_mapping')
            .select('player_id, external_id, external_name')
            .eq('platform_name', 'catapult')

        const playerMap = new Map(mappings?.map(m => [m.external_id, m.player_id]))
        console.log(`✅ ${mappings?.length} jugadores mapeados\n`)

        // 3. Obtener actividades
        const syncFrom = '2026-01-23' // Solo últimos 2 días para empezar
        console.log(`📅 Buscando actividades desde ${syncFrom}...`)

        const activitiesRes = await fetchWithTimeout(
            `${catapultUrl}/activities?start_time=${syncFrom}`,
            { headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' } },
            30000
        )

        const activities = (await activitiesRes.json() as any[])
        const sortedActivities = activities.sort((a, b) => b.start_time - a.start_time)
        console.log(`✅ ${sortedActivities.length} actividades encontradas\n`)

        let successCount = 0
        let errorCount = 0
        let timeoutCount = 0

        // 4. Procesar solo las primeras 5 actividades
        const limit = Math.min(5, sortedActivities.length)

        for (let i = 0; i < limit; i++) {
            const activity = sortedActivities[i]
            const activityDate = new Date(activity.start_time * 1000).toISOString().split('T')[0]

            console.log(`\n[${i + 1}/${limit}] 📊 ${activity.name} (${activityDate})`)
            console.log(`   ID: ${activity.id}`)
            console.log(`   ⏳ Esperando respuesta (max 2 min)...`)

            try {
                const startTime = Date.now()

                const statsRes = await fetchWithTimeout(
                    `${catapultUrl}/stats`,
                    {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${api_token}`,
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        body: JSON.stringify({
                            filter: [{ name: "activity_id", comparison: "=", value: activity.id }],
                            group_by: ["athlete_id"],
                            stats: ["total_distance", "velocity_max"]
                        })
                    },
                    TIMEOUT_MS
                )

                const elapsed = ((Date.now() - startTime) / 1000).toFixed(1)
                console.log(`   ⏱️  Respuesta recibida en ${elapsed}s`)

                if (statsRes.ok) {
                    const statsData = await statsRes.json()
                    const athleteStats = statsData.data || []

                    if (athleteStats.length === 0) {
                        console.log(`   ⚠️  Sin datos de atletas`)
                        successCount++
                    } else {
                        const loadEntries = athleteStats.map((stat: any) => {
                            const internalPlayerId = playerMap.get(stat.athlete_id)
                            if (!internalPlayerId) return null

                            return {
                                player_id: internalPlayerId,
                                date: activityDate,
                                session_type: activity.name.toLowerCase().includes('partido') ||
                                    activity.name.toLowerCase().includes('vs') ? 'match' : 'training',
                                total_distance: stat.total_distance || 0,
                                max_speed: stat.velocity_max || 0,
                                player_load: 0,
                                total_distance_min: 0,
                                updated_at: new Date().toISOString()
                            }
                        }).filter(Boolean)

                        if (loadEntries.length > 0) {
                            const { error } = await supabase.from('external_load').upsert(loadEntries, {
                                onConflict: 'player_id, date, session_type'
                            })

                            if (error) {
                                console.log(`   ❌ Error DB: ${error.message}`)
                                errorCount++
                            } else {
                                console.log(`   ✅ ${loadEntries.length} registros guardados`)
                                successCount++
                            }
                        }
                    }
                } else {
                    const errorText = await statsRes.text()
                    console.log(`   ❌ Error ${statsRes.status}: ${errorText.substring(0, 100)}`)
                    errorCount++
                }
            } catch (err: any) {
                if (err.message === 'Request timeout') {
                    console.log(`   ⏱️  TIMEOUT después de 2 minutos`)
                    timeoutCount++
                } else {
                    console.log(`   ❌ Error: ${err.message}`)
                    errorCount++
                }
            }

            // Pausa de 3 segundos entre actividades
            if (i < limit - 1) {
                console.log(`   💤 Pausa de 3 segundos...`)
                await new Promise(resolve => setTimeout(resolve, 3000))
            }
        }

        console.log(`\n\n📊 RESUMEN`)
        console.log(`════════════════════════════`)
        console.log(`✅ Exitosas: ${successCount}`)
        console.log(`❌ Errores: ${errorCount}`)
        console.log(`⏱️  Timeouts: ${timeoutCount}`)
        console.log(`\n${successCount > 0 ? '✨ Algunos datos se guardaron correctamente' : '⚠️  No se pudo guardar ningún dato'}`)

    } catch (e: any) {
        console.error('\n❌ Error crítico:', e.message)
    }
}

syncCatapultPatient()
