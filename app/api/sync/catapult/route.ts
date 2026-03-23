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
        const syncFrom = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] || ''

        const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${syncFrom}&limit=100`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })

        if (!activitiesRes.ok) throw new Error(`Catapult API Error: ${activitiesRes.status}`)
        const activities = await activitiesRes.json() as any[]

        console.log(`Sync: Procesando ${activities.length} actividades desde ${syncFrom}`)

        let totalRecordsCreated = 0

        // 4. Procesar Actividades y sus Estadísticas (PARALELIZADO para velocidad)
        const userMappings = config.mappings || {}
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
            '11d5314a-86f1-11e7-97a0-e5a382a19e37',
            'total_goalkeeping_dives', 'total_dives_left', 'total_dives_right', 'total_dives_centre',
            'total_dive_load_left', 'total_dive_load_right', 'total_dive_load_centre',
            'diveloadleft_band3_total_impact_dive_load', 'diveloadright_band3_total_impact_dive_load',
            'total_jumps', 'ima_jump_count_high_band', 'accel&decel_efforts',
            'gen2_acceleration_band6_total_effort_count', 'gen2_acceleration_band3_total_effort_count',
            'b361a660-349f-11ef-8148-06e64249fcaf',
            'b3644f10-349f-11ef-8148-06e64249fcaf'
        ]

        const customParams = Object.values(userMappings).filter(Boolean) as string[]
        const allRequestedParams = Array.from(new Set([...defaultParams, ...customParams]))

        // Procesar actividades en paralelo (con límite de concurrencia implícito por Promise.all)
        const activityPromises = activities.map(async (activity) => {
            try {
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

                if (!statsRes.ok) return 0;

                const athleteStats = await statsRes.json()
                if (!athleteStats || athleteStats.length === 0) return 0;

                const loadEntries = athleteStats.map((stat: any) => {
                    const catapultId = String(stat.athlete_id || '').trim()
                    const internalPlayerId = playerMap.get(catapultId)
                    if (!internalPlayerId) return null

                    const getMappedVal = (metricId: string, defaults: string[]) => {
                        const customId = userMappings[metricId] ? String(userMappings[metricId]).trim().toLowerCase() : null
                        const safeParse = (v: any) => {
                            if (v === undefined || v === null || v === '') return 0;
                            if (typeof v === 'number') return v;
                            if (Array.isArray(v)) v = v[0] || 0;
                            if (typeof v === 'object' && v !== null) {
                                v = v.value ?? v.total ?? v.score ?? Object.values(v)[0] ?? 0;
                            }
                            const num = parseFloat(String(v).replace(',', '.').replace(/[^0-9.-]/g, ''));
                            return isNaN(num) ? 0 : num;
                        }

                        const lowerStat = Object.keys(stat).reduce((acc: any, key) => {
                            acc[key.toLowerCase()] = stat[key];
                            return acc;
                        }, {});

                        let val = 0;
                        if (customId && lowerStat[customId] !== undefined) val = safeParse(lowerStat[customId]);
                        if (!val) {
                            for (const d of defaults) {
                                if (lowerStat[d.toLowerCase()] !== undefined) {
                                    val = safeParse(lowerStat[d.toLowerCase()]);
                                    if (val) break;
                                }
                            }
                        }
                        if (metricId === 'hr_max_percent' && val > 0 && val <= 1) val *= 100;
                        return val;
                    }

                    const dateObj = new Date(activity.start_time * 1000)
                    // Use UTC time to avoid 1-hour drift due to local server timezones/DST
                    // Safe access to avoid TS "Object is possibly undefined"
                    const startTime = dateObj.toISOString().split('T')[1]?.split('.')[0] || '00:00:00';
                    const dayCode = activity.day_code || activity.daycode || activity.Daycode || activity.DayCode || (activity.metadata?.day_code) || "";
                    const tags = activity.tags || activity.tag_names || []
                    const activityName = activity.name || ""
                    const normalizedTags = Array.isArray(tags) ? tags.map((t: any) => String(t).toLowerCase()) : []
                    const normalizedDayCode = String(dayCode).toUpperCase().trim()

                    const isMatch = normalizedTags.some(t => t.includes('match') || t.includes('partido') || t === 'md') || 
                                   activityName.toLowerCase().includes('match') || normalizedDayCode === 'MD';

                    let finalLabel = normalizedDayCode || activityName.match(/MD\s*[-+\d]*/i)?.[0]?.toUpperCase() || 
                                    normalizedTags.find(t => t.includes('md'))?.toUpperCase() || "";

                    const v4 = getMappedVal('hsr_21_24', ['velocity_band4_total_distance', '0e645c24-c15e-4a2c-a2c1-20faec4c86e7'])
                    const v5 = getMappedVal('hsr_24_28', ['velocity_band5_total_distance', 'a375d4f1-02a9-4eef-852b-535c026dc5e1'])
                    const v6 = getMappedVal('hsr_plus_28', ['velocity_band6_total_distance', '6d82ed8c-fae1-48d3-b0b0-d2662799dd62'])
                    let hsrTotal = getMappedVal('hsr_total', ['hs_distance', 'total_hsr_distance', 'f677e2a5-3476-11ef-8148-06e64249fcaf']) || (v4 + v5 + v6);

                    return {
                        player_id: internalPlayerId,
                        date: dateObj.toISOString().split('T')[0] || '',
                        start_time: startTime,
                        session_type: isMatch ? 'match' : 'training',
                        session_label: finalLabel,
                        catapult_tags: tags,
                        total_distance: getMappedVal('total_distance', ['total_distance']),
                        max_speed: getMappedVal('max_speed', ['max_vel', 'velocity_max', 'athlete_max_velocity']),
                        player_load: getMappedVal('player_load', ['total_player_load', 'player_load']),
                        total_distance_min: getMappedVal('total_distance_min', ['meterage_per_minute', 'distance_per_minute']),
                        hsr_total: hsrTotal,
                        hsr_21_24: v4, hsr_24_28: v5, hsr_plus_28: v6,
                        hsr_efforts: getMappedVal('hsr_efforts', ['high_speed_efforts', 'sprint_efforts']),
                        accelerations: getMappedVal('accelerations', ['gen2_acceleration_band7plus_total_effort_count', 'acceleration_efforts']),
                        decelerations: getMappedVal('decelerations', ['gen2_acceleration_band2plus_total_effort_count', 'deceleration_efforts']),
                        hmld: getMappedVal('hmld', ['hmld_gen2', 'high_metabolic_load_distance']),
                        red_zone: getMappedVal('red_zone', ['red_zone']),
                        running_imbalance: getMappedVal('running_imbalance', ['running_imbalance']),
                        hr_max: getMappedVal('hr_max', ['max_heart_rate']),
                        hr_max_percent: getMappedVal('hr_max_percent', ['heart_rate_max_percent', 'max_hr_percent']),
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
                        organization_id: config.organization_id,
                        updated_at: new Date().toISOString()
                    };
                }).filter(Boolean);

                if (loadEntries.length > 0) {
                    const { error: upsertError } = await supabase.from('external_load').upsert(loadEntries, {
                        onConflict: 'player_id, date, start_time'
                    })
                    if (upsertError) throw upsertError;
                    return loadEntries.length;
                }
                return 0;
            } catch (err) {
                console.error(`Error syncing activity ${activity.id}:`, err);
                return 0;
            }
        });

        const results = await Promise.all(activityPromises);
        totalRecordsCreated = results.reduce((a, b) => a + b, 0);

        // 5. Actualizar fecha de sincronización
        await supabase.from('integrations_config').update({
            last_sync_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        }).eq('platform', 'catapult')

        let statusMessage = `Sincronización completada: ${totalRecordsCreated} registros actualizados.`;
        if (totalRecordsCreated === 0 && activities.length > 0) {
            statusMessage = `Se encontraron ${activities.length} actividades pero no hubo jugadores mapeados con datos válidos en ellas.`;
        } else if (activities.length === 0) {
            statusMessage = "No se encontraron actividades nuevas en los últimos 10 días.";
        }

        return NextResponse.json({
            success: true,
            message: statusMessage,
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
