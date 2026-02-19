import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST() {
    try {
        const supabase = await createClient()

        // 1. Obtener Configuración
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .single()

        if (!config || !config.credentials) {
            return NextResponse.json({ error: 'Catapult config not found' }, { status: 404 })
        }

        const { api_token } = config.credentials
        const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

        // 2. Mapeos de Jugadores
        const { data: mappings } = await supabase
            .from('player_external_mapping')
            .select('player_id, external_id')
            .eq('platform_name', 'catapult')

        if (!mappings || mappings.length === 0) {
            return NextResponse.json({ success: true, message: 'No athletes mapped' })
        }

        const playerMap = new Map(mappings.map(m => [m.external_id, m.player_id]))

        // 3. Obtener Actividades (Últimos 10 días para mayor seguridad)
        const syncFrom = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

        const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${syncFrom}&limit=20`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })

        if (!activitiesRes.ok) throw new Error(`Catapult API Error: ${activitiesRes.status}`)
        const activities = await activitiesRes.json() as any[]

        console.log(`Sync: Procesando ${activities.length} actividades desde ${syncFrom}`)

        let totalRecordsCreated = 0

        // 4. Procesar Actividades y sus Estadísticas
        const userMappings = config.mappings || {}

        // Determinar qué parámetros pedir a la API
        // Pedimos los mapeados por el usuario + los básicos por defecto
        const defaultParams = [
            'total_distance', 'heart_rate_max_percent',
            'max_vel', 'velocity_max', 'athlete_max_velocity',
            'meterage_per_minute', 'distance_per_minute',
            'total_player_load', 'player_load',
            'hmld_gen2', 'high_metabolic_load_distance',
            'high_speed_efforts', 'sprint_efforts', 'hs_effort_count',
            'hs_distance', 'total_hsr_distance',
            'velocity_band4_total_distance', 'velocity_band5_total_distance', 'velocity_band6_total_distance',
            'gen2_acceleration_band7plus_total_effort_count', 'gen2_acceleration_band2plus_total_effort_count',
            'running_imbalance'
        ]

        const customParams = Object.values(userMappings).filter(Boolean) as string[]
        const allRequestedParams = Array.from(new Set([...defaultParams, ...customParams]))

        for (const activity of activities) {
            const statsBody = {
                filters: [{ name: 'activity_id', values: [activity.id], comparison: '=' }],
                group_by: ['athlete'],
                parameters: allRequestedParams,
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
                const athleteStats = await statsRes.json()

                // Logging de las llaves que recibimos de Catapult para debug
                if (activity.id === activities[0].id && athleteStats.length > 0) {
                    console.log('API SYNC DEBUG - Actividad:', activity.name)
                    console.log('PARAMETROS RECIBIDOS:', Object.keys(athleteStats[0]))
                }

                const loadEntries = athleteStats.map((stat: any) => {
                    const internalPlayerId = playerMap.get(stat.athlete_id)
                    if (!internalPlayerId) return null

                    // Helper para obtener valor basado en mapeo del usuario o fallback
                    const getMappedVal = (metricId: string, defaults: string[]) => {
                        const customId = userMappings[metricId]
                        let val = 0

                        // 1. Intentar con customId
                        if (customId && stat[customId] !== undefined) {
                            val = Number(stat[customId])
                        }

                        // 2. Si es 0 o null, intentar con defaults
                        if (!val || val === 0) {
                            for (const d of defaults) {
                                if (stat[d] !== undefined && stat[d] !== null && stat[d] !== 0) {
                                    val = Number(stat[d])
                                    break
                                }
                            }
                        }
                        return isNaN(val) ? 0 : val
                    }

                    // Formatear hora de inicio (HH:MM:SS)
                    const dateObj = new Date(activity.start_time * 1000)
                    const startTime = [
                        dateObj.getHours().toString().padStart(2, '0'),
                        dateObj.getMinutes().toString().padStart(2, '0'),
                        dateObj.getSeconds().toString().padStart(2, '0')
                    ].join(':')

                    // Extraer Daycode únicamente (según petición del usuario)
                    const dayCode = activity.day_code ||
                        activity.daycode ||
                        activity.Daycode ||
                        activity.DayCode ||
                        (activity.metadata && (activity.metadata.day_code || activity.metadata.daycode)) ||
                        ""

                    const tags = activity.tags || activity.tag_names || []
                    const activityName = activity.name || ""
                    const normalizedTags = Array.isArray(tags) ? tags.map((t: any) => String(t).toLowerCase()) : []

                    const normalizedDayCode = String(dayCode).toUpperCase().trim()

                    // Determinar si es partido para el tipo interno
                    const isMatch = normalizedTags.some(t => t.includes('partido') || t.includes('match') || t.includes('juego') || t === 'md') ||
                        activityName.toLowerCase().includes('partido') ||
                        activityName.toLowerCase().includes('match') ||
                        normalizedDayCode === 'MD' ||
                        normalizedDayCode.includes('PARTIDO') ||
                        normalizedDayCode.includes('MATCH')

                    let finalLabel = String(dayCode).trim()

                    // Fallback: Si no hay Daycode, buscar en el nombre de la actividad o tags
                    if (!finalLabel) {
                        const mdMatch = activityName.match(/MD\s*[-+\d]*/i);
                        if (mdMatch) {
                            finalLabel = mdMatch[0].toUpperCase();
                        } else {
                            const tagMatch = normalizedTags.find(t => t.includes('md-') || t.includes('md+') || t === 'md');
                            if (tagMatch) finalLabel = tagMatch.toUpperCase();
                        }
                    }

                    const v4 = getMappedVal('hsr_21_24', ['velocity_band4_total_distance', '0e645c24-c15e-4a2c-a2c1-20faec4c86e7'])
                    const v5 = getMappedVal('hsr_24_28', ['velocity_band5_total_distance', 'a375d4f1-02a9-4eef-852b-535c026dc5e1'])
                    const v6 = getMappedVal('hsr_plus_28', ['velocity_band6_total_distance', '6d82ed8c-fae1-48d3-b0b0-d2662799dd62'])
                    let hsrTotal = getMappedVal('hsr_total', ['hs_distance', 'total_hsr_distance', 'f677e2a5-3476-11ef-8148-06e64249fcaf'])

                    // Si HSR Total es 0 pero tenemos bandas, las sumamos
                    if (hsrTotal === 0 && (v4 > 0 || v5 > 0 || v6 > 0)) {
                        hsrTotal = v4 + v5 + v6
                    }

                    return {
                        player_id: internalPlayerId,
                        date: dateObj.toISOString().split('T')[0],
                        start_time: startTime,
                        session_type: isMatch ? 'match' : 'training',
                        session_label: finalLabel,
                        catapult_tags: tags,

                        // Core metrics
                        total_distance: getMappedVal('total_distance', ['total_distance']),
                        max_speed: getMappedVal('max_speed', ['max_vel', 'velocity_max', 'athlete_max_velocity']),
                        player_load: getMappedVal('player_load', ['total_player_load', 'average_player_load_session', 'player_load']),
                        total_distance_min: getMappedVal('total_distance_min', ['meterage_per_minute', 'distance_per_minute', 'b28ff378-92e5-11e3-b9b6-22000af8166b']),

                        // Advanced metrics
                        hsr_total: hsrTotal,
                        hsr_21_24: v4,
                        hsr_24_28: v5,
                        hsr_plus_28: v6,
                        hsr_efforts: getMappedVal('hsr_efforts', ['high_speed_efforts', 'sprint_efforts', 'hs_effort_count', 'f679e0bc-3476-11ef-8148-06e64249fcaf']),

                        accelerations: getMappedVal('accelerations', ['gen2_acceleration_band7plus_total_effort_count', 'acceleration_efforts']),
                        decelerations: getMappedVal('decelerations', ['gen2_acceleration_band2plus_total_effort_count', 'deceleration_efforts']),
                        hmld: getMappedVal('hmld', ['hmld_gen2', 'high_metabolic_load_distance', '8b6301f3-3e04-11ef-8148-06e64249fcaf']),

                        red_zone: getMappedVal('red_zone', ['red_zone', 'f67f1fae-3476-11ef-8148-06e64249fcaf']),
                        running_imbalance: getMappedVal('running_imbalance', ['running_imbalance', '350e0f6f-3477-11ef-8148-06e64249fcaf']),
                        hr_max: getMappedVal('hr_max', ['max_heart_rate', 'b8253b86-8484-11e2-97f1-53b3868817d9']),
                        hr_max_percent: getMappedVal('hr_max_percent', ['heart_rate_max_percent']),
                        organization_id: config.organization_id,
                        updated_at: new Date().toISOString()
                    }
                }).filter(Boolean)

                if (loadEntries.length > 0) {
                    // Deduplicación previa al Upsert: 
                    // Si Catapult nos manda dos "actividades" para el mismo atleta el mismo día con métricas idénticas, las unificamos.
                    const uniqueLoadEntries = loadEntries.reduce((acc: any[], current: any) => {
                        const duplicate = acc.find(item =>
                            item.player_id === current.player_id &&
                            item.date === current.date &&
                            Math.abs(item.total_distance - current.total_distance) < 1 // Si la distancia es casi idéntica
                        );
                        if (!duplicate) {
                            acc.push(current);
                        } else if (current.start_time < duplicate.start_time) {
                            // Si son duplicados, preferimos la que empiece antes (o simplemente mantenemos una)
                        }
                        return acc;
                    }, []);

                    const { error: upsertError } = await supabase.from('external_load').upsert(uniqueLoadEntries, {
                        onConflict: 'player_id, date, start_time'
                    })

                    if (upsertError) {
                        console.error('Upsert Error:', upsertError)
                        throw upsertError
                    }
                    totalRecordsCreated += uniqueLoadEntries.length
                }
            }
        }

        // 5. Actualizar fecha de sincronización
        await supabase.from('integrations_config').update({
            last_sync_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        }).eq('platform', 'catapult')

        return NextResponse.json({
            success: true,
            summary: {
                activities_found: activities.length,
                records_updated: totalRecordsCreated
            }
        })

    } catch (error: any) {
        console.error('Sync Catapult Error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
