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

        const playerMap = new Map(mappings.map(m => [(m.external_id || '').trim(), m.player_id]))

        // 3. Obtener Actividades (Últimos 10 días para mayor seguridad)
        const syncFrom = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

        const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${syncFrom}&limit=100`, {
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
            'total_distance', 'heart_rate_max_percent', 'max_heart_rate', 'red_zone',
            'max_vel', 'velocity_max', 'athlete_max_velocity',
            'meterage_per_minute', 'distance_per_minute',
            'total_player_load', 'player_load',
            'hmld_gen2', 'high_metabolic_load_distance',
            'high_speed_efforts', 'sprint_efforts', 'hs_effort_count',
            'hs_distance', 'total_hsr_distance',
            'velocity_band4_total_distance', 'velocity_band5_total_distance', 'velocity_band6_total_distance',
            'gen2_acceleration_band7plus_total_effort_count', 'gen2_acceleration_band2plus_total_effort_count',
            'gen2_deceleration_band7plus_total_effort_count',
            'running_imbalance', 'max_heart_rate_percent', 'max_hr_percent', 'percentage_max_heart_rate',
            '11d5314a-86f1-11e7-97a0-e5a382a19e37', // Max HR (% Max)
            // Goalkeeper specific
            'total_goalkeeping_dives', 'total_dives_left', 'total_dives_right', 'total_dives_centre',
            'total_dive_load_left', 'total_dive_load_right', 'total_dive_load_centre',
            'diveloadleft_band3_total_impact_dive_load', 'diveloadright_band3_total_impact_dive_load',
            'total_jumps', 'ima_jump_count_high_band', 'accel&decel_efforts',
            'gen2_acceleration_band6_total_effort_count', 'gen2_acceleration_band3_total_effort_count',
            'b361a660-349f-11ef-8148-06e64249fcaf', // GK Dive Load / min
            'b3644f10-349f-11ef-8148-06e64249fcaf'  // Avg Time To Feet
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
                    const catapultId = String(stat.athlete_id || '').trim()
                    const internalPlayerId = playerMap.get(catapultId)
                    if (!internalPlayerId) return null

                    // Helper para obtener valor basado en mapeo del usuario o fallback
                    const getMappedVal = (metricId: string, defaults: string[]) => {
                        const customId = userMappings[metricId] ? String(userMappings[metricId]).trim().toLowerCase() : null

                        const safeParse = (v: any) => {
                            if (v === undefined || v === null || v === '') return 0;
                            if (typeof v === 'number') return v;

                            // Extraer de Arrays y Objetos
                            if (Array.isArray(v)) {
                                if (v.length > 0) v = v[0];
                                else return 0;
                            }

                            if (typeof v === 'object' && v !== null) {
                                if (v.value !== undefined && v.value !== null) v = v.value;
                                else if (v.total !== undefined && v.total !== null) v = v.total;
                                else if (v.score !== undefined && v.score !== null) v = v.score;
                                else {
                                    // Búsqueda profunda de rescate por si el objeto tiene otra llave
                                    const firstVal = Object.values(v)[0];
                                    if (firstVal !== undefined && firstVal !== null) v = firstVal;
                                    else return 0;
                                }
                            }

                            const str = String(v).replace(',', '.').replace(/[^0-9.-]/g, '');
                            const num = parseFloat(str);
                            return isNaN(num) ? 0 : num;
                        }

                        // Catapult a veces devuelve los GUIDs en mayúsculas o minúsculas aleatoriamente
                        const lowerStat = Object.keys(stat).reduce((acc: any, key) => {
                            acc[key.toLowerCase()] = stat[key];
                            return acc;
                        }, {});

                        let val = 0

                        // 1. Intentar con customId
                        if (customId && lowerStat[customId] !== undefined && lowerStat[customId] !== null) {
                            val = safeParse(lowerStat[customId])
                        }

                        // 2. Si es 0 o null, intentar con defaults
                        if (!val || val === 0) {
                            for (const d of defaults) {
                                const dLower = d.toLowerCase();
                                if (lowerStat[dLower] !== undefined && lowerStat[dLower] !== null) {
                                    const parsed = safeParse(lowerStat[dLower]);
                                    if (parsed !== 0) {
                                        val = parsed;
                                        break;
                                    }
                                }
                            }
                        }

                        // Si Catapult manda el porcentaje como decimal ej 0.96 en lugar de 96
                        if (metricId === 'hr_max_percent' && val > 0 && val <= 1) {
                            val = val * 100;
                        }

                        return val;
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

                    const res: any = {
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

                        accelerations: getMappedVal('accelerations', ['gen2_acceleration_band7plus_total_effort_count', 'acceleration_efforts', 'gen2_acceleration_band7_total_effort_count']),
                        decelerations: getMappedVal('decelerations', ['gen2_acceleration_band2plus_total_effort_count', 'deceleration_efforts', 'gen2_deceleration_band7plus_total_effort_count']),
                        hmld: getMappedVal('hmld', ['hmld_gen2', 'high_metabolic_load_distance', '8b6301f3-3e04-11ef-8148-06e64249fcaf']),

                        red_zone: getMappedVal('red_zone', ['red_zone', 'f67f1fae-3476-11ef-8148-06e64249fcaf']),
                        running_imbalance: getMappedVal('running_imbalance', ['running_imbalance', '350e0f6f-3477-11ef-8148-06e64249fcaf']),
                        hr_max: getMappedVal('hr_max', ['max_heart_rate', 'b8253b86-8484-11e2-97f1-53b3868817d9']),
                        hr_max_percent: getMappedVal('hr_max_percent', ['heart_rate_max_percent', 'max_heart_rate_percent', 'max_hr_percent', 'percentage_max_heart_rate', '11d5314a-86f1-11e7-97a0-e5a382a19e37']),

                        // Goalkeeper specific metrics
                        dive_count: getMappedVal('dive_count', ['total_goalkeeping_dives']),
                        dive_left_count: getMappedVal('dive_left_count', ['total_dives_left']),
                        dive_right_count: getMappedVal('dive_right_count', ['total_dives_right']),
                        dive_center_count: getMappedVal('dive_center_count', ['total_dives_centre']),
                        dive_load_left: getMappedVal('dive_load_left', ['total_dive_load_left']),
                        dive_load_right: getMappedVal('dive_load_right', ['total_dive_load_right']),
                        dive_load_center: getMappedVal('dive_load_center', ['total_dive_load_centre']),
                        impact_dive_load_left_high: getMappedVal('impact_dive_load_left_high', ['diveloadleft_band3_total_impact_dive_load']),
                        impact_dive_load_right_high: getMappedVal('impact_dive_load_right_high', ['diveloadright_band3_total_impact_dive_load']),
                        total_jumps: getMappedVal('total_jumps', ['total_jumps']),
                        ima_jump_count_high: getMappedVal('ima_jump_count_high', ['ima_jump_count_high_band']),
                        accel_b1_avg_efforts: getMappedVal('accel_b1_avg_efforts', ['gen2_acceleration_band6_total_effort_count']),
                        decel_b1_avg_efforts: getMappedVal('decel_b1_avg_efforts', ['gen2_acceleration_band3_total_effort_count']),
                        accel_decel_efforts: getMappedVal('accel_decel_efforts', ['accel&decel_efforts']),
                        dive_load_min: getMappedVal('dive_load_min', ['b361a660-349f-11ef-8148-06e64249fcaf']),
                        avg_time_to_feet: getMappedVal('avg_time_to_feet', ['b3644f10-349f-11ef-8148-06e64249fcaf']),
                        dive_load_total: 0, // Se calculará después o se puede sumar aquí


                        organization_id: config.organization_id,
                        updated_at: new Date().toISOString()
                    };

                    // Cálculo de Carga Total de Saltos si existe
                    res.dive_load_total = Number(res.dive_load_left || 0) + Number(res.dive_load_right || 0) + Number(res.dive_load_center || 0);
                    
                    return res;
                }).filter(Boolean)

                // Deduplicación PREVIA: Si Catapult nos manda dos "actividades" para el mismo atleta el mismo día con métricas idénticas, las unificamos.
                const uniqueLoadEntries = loadEntries.reduce((acc: any[], current: any) => {
                    const duplicate = acc.find(item =>
                        item.player_id === current.player_id &&
                        item.date === current.date &&
                        Math.abs(item.total_distance - current.total_distance) < 0.5 // Distancia idéntica
                    );
                    if (!duplicate) {
                        acc.push(current);
                    }
                    return acc;
                }, []);

                // Deduplicación contra la BASE DE DATOS: Si ya existe una sesión ese día con la misma distancia aproximada, no insertamos duplicado por culpa de la hora/zona horaria
                const { data: existingSessions } = await supabase
                    .from('external_load')
                    .select('player_id, date, total_distance, accelerations, hsr_total, start_time, red_zone, hr_max, hr_max_percent')
                    .in('player_id', uniqueLoadEntries.map((e: any) => e.player_id))
                    .in('date', uniqueLoadEntries.map((e: any) => e.date))

                const finalEntries = uniqueLoadEntries.filter((entry: any) => {
                    if (!existingSessions) return true;

                    // Buscamos si ya existe algo parecido en este día para este jugador
                    const existing = existingSessions.find(prev =>
                        prev.player_id === entry.player_id &&
                        prev.date === entry.date &&
                        (
                            // Opción A: Distancia idéntica o casi idéntica
                            Math.abs(prev.total_distance - entry.total_distance) < 2.0 ||
                            // Opción B: Si la distancia es muy cercana (1%)
                            Math.abs(prev.total_distance - entry.total_distance) / (prev.total_distance || 1) < 0.01 ||
                            // Opción C: Si la hora es muy cercana (ej. mismo minuto o segundo de diferencia)
                            (prev.start_time && entry.start_time && prev.start_time.substring(0, 5) === entry.start_time.substring(0, 5))
                        )
                    );

                    if (!existing) return true;

                    // Si existe algo parecido, solo lo dejamos pasar para el UPSERT de Supabase si tenemos una CLAVE CONFLICTIVA
                    // para que el UPSERT realmente actualice en lugar de insertar un nuevo registro.
                    // Si el start_time es distinto, forzamos que use el start_time de la DB para que el UPSERT lo actualice
                    if (existing.start_time !== entry.start_time) {
                        entry.start_time = existing.start_time; // Reutilizamos la hora antigua para forzar el conflicto de upsert y ACTUALIZAR
                    }

                    // Si el existente tiene 0 en aceleraciones pero el nuevo tiene datos, lo dejamos pasar para que actualice
                    if (!existing.accelerations && entry.accelerations > 0) return true;
                    if (!existing.hsr_total && entry.hsr_total > 0) return true;
                    if (!existing.red_zone && entry.red_zone > 0) return true;
                    if (!existing.hr_max && entry.hr_max > 0) return true;
                    if (!existing.hr_max_percent && entry.hr_max_percent > 0) return true;

                    // Siempre actualizamos si existe. El UPSERT de Supabase es seguro y así garantizamos que
                    // los valores como fc_max o hr_max_percent que se habían guardado mal como 0 se sobreescriban
                    // sin importar cuándo hagamos click.
                    return true;
                });

                if (finalEntries.length > 0) {
                    const { error: upsertError } = await supabase.from('external_load').upsert(finalEntries, {
                        onConflict: 'player_id, date, start_time'
                    })

                    if (upsertError) {
                        console.error('Upsert Error:', upsertError)
                        throw upsertError
                    }
                    totalRecordsCreated += finalEntries.length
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
