
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncCatapultRobust() {
    try {
        console.log('🚀 Iniciando sincronización robusta de Catapult...\n')

        // 1. Obtener configuración
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .single()

        const { api_token } = config.credentials
        const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

        // 2. Obtener mapeo de jugadores
        const { data: mappings } = await supabase
            .from('player_external_mapping')
            .select('player_id, external_id, external_name')
            .eq('platform_name', 'catapult')

        const playerMap = new Map(mappings?.map(m => [m.external_id, m.player_id]))
        console.log(`✅ ${mappings?.length} jugadores mapeados\n`)

        // 3. Obtener actividades recientes
        const syncFrom = '2026-01-20'
        console.log(`📅 Buscando actividades desde ${syncFrom}...`)

        const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${syncFrom}`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })

        const activities = (await activitiesRes.json() as any[])
        if (!Array.isArray(activities)) {
            console.error('❌ Respuesta inválida de actividades')
            return
        }

        // Ordenar por fecha más reciente primero
        const sortedActivities = activities.sort((a, b) => b.start_time - a.start_time)
        console.log(`✅ ${sortedActivities.length} actividades encontradas\n`)

        let successCount = 0
        let errorCount = 0
        let totalRecords = 0

        // 4. Procesar actividades una por una con reintentos
        for (let i = 0; i < Math.min(sortedActivities.length, 30); i++) {
            const activity = sortedActivities[i]
            const activityDate = new Date(activity.start_time * 1000).toISOString().split('T')[0]

            console.log(`\n[${i + 1}/30] 📊 ${activity.name} (${activityDate})`)

            // Intentar hasta 3 veces con diferentes conjuntos de métricas
            let success = false
            const metricSets = [
                ['total_distance', 'velocity_max'],
                ['total_distance'],
                ['player_load']
            ]

            for (let attempt = 0; attempt < metricSets.length && !success; attempt++) {
                try {
                    const stats = metricSets[attempt]

                    const statsRes = await fetch(`${catapultUrl}/stats`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${api_token}`,
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        body: JSON.stringify({
                            filter: [{ name: "activity_id", comparison: "=", value: activity.id }],
                            group_by: ["athlete_id"],
                            stats: stats
                        })
                    })

                    if (statsRes.ok) {
                        const statsData = await statsRes.json()
                        const athleteStats = statsData.data || []

                        if (athleteStats.length === 0) {
                            console.log(`   ⚠️  Sin datos de atletas`)
                            success = true
                            break
                        }

                        const loadEntries = athleteStats.map((stat: any) => {
                            const internalPlayerId = playerMap.get(stat.athlete_id)
                            if (!internalPlayerId) return null

                            // Extraer etiquetas y determinar tipo/etiqueta de sesión
                            const dayCode = activity.day_code || activity.daycode || ""
                            const tags = activity.tags || activity.tag_names || []
                            const activityName = activity.name || ""
                            const normalizedTags = Array.isArray(tags) ? tags.map((t: any) => String(t).toLowerCase()) : []

                            const isMatch = normalizedTags.some(t => t.includes('partido') || t.includes('match') || t.includes('juego')) ||
                                activityName.toLowerCase().includes('partido') ||
                                activityName.toLowerCase().includes('match') ||
                                String(dayCode).toUpperCase().includes('MD')

                            let finalLabel = String(dayCode).trim()

                            // Fallback: Si no hay Daycode, buscar en el nombre de la actividad o tags
                            if (!finalLabel) {
                                const mdMatch = activityName.match(/MD\s*[-+\d]*/i);
                                if (mdMatch) {
                                    finalLabel = mdMatch[0].toUpperCase();
                                } else {
                                    const tagMatch = normalizedTags.find(t => (t as string).includes('md-') || (t as string).includes('md+') || t === 'md');
                                    if (tagMatch) finalLabel = tagMatch.toUpperCase();
                                }
                            }

                            return {
                                player_id: internalPlayerId,
                                date: activityDate,
                                session_type: isMatch ? 'match' : 'training',
                                session_label: finalLabel,
                                catapult_tags: tags,
                                total_distance: stat.total_distance || 0,
                                max_speed: stat.velocity_max || 0,
                                player_load: stat.player_load || 0,
                                total_distance_min: stat.distance_per_minute || 0,
                                updated_at: new Date().toISOString()
                            }
                        }).filter(Boolean)

                        if (loadEntries.length > 0) {
                            const { error } = await supabase.from('external_load').upsert(loadEntries, {
                                onConflict: 'player_id, date, start_time'
                            })

                            if (error) {
                                console.log(`   ❌ Error DB: ${error.message}`)
                            } else {
                                console.log(`   ✅ ${loadEntries.length} registros guardados`)
                                totalRecords += loadEntries.length
                                successCount++
                                success = true
                            }
                        }
                    } else if (statsRes.status === 500) {
                        if (attempt < metricSets.length - 1) {
                            console.log(`   ⚠️  Error 500, reintentando con menos métricas...`)
                            await new Promise(resolve => setTimeout(resolve, 1000))
                        } else {
                            console.log(`   ❌ Error 500 persistente`)
                            errorCount++
                        }
                    } else {
                        console.log(`   ❌ Error ${statsRes.status}`)
                        errorCount++
                        break
                    }
                } catch (err: any) {
                    console.log(`   ❌ Excepción: ${err.message}`)
                    if (attempt === metricSets.length - 1) {
                        errorCount++
                    }
                }
            }

            // Pequeña pausa entre actividades para no saturar la API
            if (i < Math.min(sortedActivities.length, 30) - 1) {
                await new Promise(resolve => setTimeout(resolve, 500))
            }
        }

        console.log(`\n\n📊 RESUMEN DE SINCRONIZACIÓN`)
        console.log(`════════════════════════════`)
        console.log(`✅ Actividades procesadas exitosamente: ${successCount}`)
        console.log(`❌ Actividades con error: ${errorCount}`)
        console.log(`📝 Total de registros guardados: ${totalRecords}`)
        console.log(`\n✨ Sincronización completada`)

    } catch (e: any) {
        console.error('\n❌ Error crítico:', e.message)
    }
}

syncCatapultRobust()
