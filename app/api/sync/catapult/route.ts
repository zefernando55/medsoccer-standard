import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

interface ExternalLoadEntry {
    player_id: string;
    date: string;
    start_time: string;
    session_type: string;
    session_label: string;
    catapult_tags: any[];
    total_distance: number;
    max_speed: number;
    player_load: number;
    total_distance_min: number;
    hsr_total: number;
    hsr_21_24: number;
    hsr_24_28: number;
    hsr_plus_28: number;
    hsr_efforts: number;
    accelerations: number;
    decelerations: number;
    hmld: number;
    red_zone: number;
    running_imbalance: number;
    hr_max: number;
    hr_max_percent: number;
    dive_count: number;
    dive_left_count: number;
    dive_right_count: number;
    dive_center_count: number;
    dive_load_left: number;
    dive_load_right: number;
    dive_load_center: number;
    impact_dive_load_left_high: number;
    impact_dive_load_right_high: number;
    total_jumps: number;
    ima_jump_count_high: number;
    accel_b1_avg_efforts: number;
    decel_b1_avg_efforts: number;
    accel_decel_efforts: number;
    organization_id: string;
    updated_at: string;
}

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

        const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${syncFrom}&limit=20`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })

        if (!activitiesRes.ok) throw new Error(`Catapult API Error: ${activitiesRes.status}`)
        const activities = await activitiesRes.json() as any[]

        console.log(`Sync: Procesando ${activities.length} actividades desde ${syncFrom}`)

        let totalRecordsCreated = 0

        // 4. Procesar Actividades y sus Estadísticas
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
            '11d5314a-86f1-11e7-97a0-e5a382a19e37', // Max HR (% Max)
            // Goalkeeper specific
            'total_dive_count', 'dive_count', 'dive_left_count', 'dive_right_count', 'dive_center_count', 'dive_centre_count',
            'total_dive_load_left', 'total_dive_load_right', 'total_dive_load_centre', 'total_dive_load_center',
            'total_impact_dive_load_left_high_intensity', 'total_impact_dive_load_right_high_intensity',
            'total_jump_count', 'total_jumps', 'ima_jump_count_high_band',
            'acceleration_b1_average_efforts_session_gen_2', 'deceleration_b1_average_efforts_session_gen_2', 'accel_decel_efforts',
            // Specific strings from user
            "Total Dive Count", "Dive Left Count", "Dive Right Count", "Dive Centre Count", "Total Dive Load Left", "Total Dive Load Right",
            "Total Impact Dive Load Left High Intensity", "Total Impact Dive Load Right High Intensity", "Total Jumps", "IMA Jump Count High Band",
            "Total Dive Load Centre", "Acceleration B1 Average Efforts (Session) (Gen 2)", "Deceleration B1 Average Efforts (Session) (Gen 2)", "Accel + Decel Efforts"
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

                const currentLoadEntries = (athleteStats.map((stat: any) => {
                    const catapultId = String(stat.athlete_id || '').trim()
                    const internalPlayerId = playerMap.get(catapultId)
                    if (!internalPlayerId) return null

                    // Debug: log first athlete's raw keys to see parameter names
                    if (activities.indexOf(activity) === 0 && athleteStats.indexOf(stat) === 0) {
                        console.log('Catapult Stats Keys found:', Object.keys(stat));
                    }

                    const getMappedVal = (metricId: string, defaults: string[]) => {
                        const customId = userMappings[metricId] ? String(userMappings[metricId]).trim().toLowerCase() : null
                        const safeParse = (v: any) => {
                            if (v === undefined || v === null || v === '') return 0;
                            if (typeof v === 'number') return v;
                            if (Array.isArray(v)) {
                                if (v.length > 0) v = v[0];
                                else return 0;
                            }
                            if (typeof v === 'object' && v !== null) {
                                if (v.value !== undefined && v.value !== null) v = v.value;
                                else if (v.total !== undefined && v.total !== null) v = v.total;
                                else if (v.score !== undefined && v.score !== null) v = v.score;
                                else {
                                    const firstVal = Object.values(v)[0];
                                    if (firstVal !== undefined && firstVal !== null) v = firstVal;
                                    else return 0;
                                }
                            }
                            const str = String(v).replace(',', '.').replace(/[^0-9.-]/g, '');
                            const num = parseFloat(str);
                            return isNaN(num) ? 0 : num;
                        }
                        const lowerStat = Object.keys(stat).reduce((acc: any, key) => {
                            acc[key.toLowerCase()] = stat[key];
                            return acc;
                        }, {});
                        let val = 0
                        if (customId && lowerStat[customId] !== undefined && lowerStat[customId] !== null) {
                            val = safeParse(lowerStat[customId])
                        }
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
                        if (metricId === 'hr_max_percent' && val > 0 && val <= 1) val = val * 100;
                        return val;
                    }

                    const dateObj = new Date(activity.start_time * 1000)
                    const startTime = [
                        dateObj.getHours().toString().padStart(2, '0'),
                        dateObj.getMinutes().toString().padStart(2, '0'),
                        dateObj.getSeconds().toString().padStart(2, '0')
                    ].join(':')

                    const dayCode = activity.day_code || activity.daycode || activity.Daycode || activity.DayCode || (activity.metadata && (activity.metadata.day_code || activity.metadata.daycode)) || ""
                    const tags = activity.tags || activity.tag_names || []
                    const activityName = activity.name || ""
                    const normalizedTags = Array.isArray(tags) ? tags.map((t: any) => String(t).toLowerCase()) : []
                    const normalizedDayCode = String(dayCode).toUpperCase().trim()
                    const isMatch = normalizedTags.some(t => t.includes('partido') || t.includes('match') || t.includes('juego') || t === 'md') ||
                        activityName.toLowerCase().includes('partido') ||
                        activityName.toLowerCase().includes('match') ||
                        normalizedDayCode === 'MD' || normalizedDayCode.includes('PARTIDO') || normalizedDayCode.includes('MATCH')

                    let finalLabel = String(dayCode).trim()
                    if (!finalLabel) {
                        const mdMatch = activityName.match(/MD\s*[-+\d]*/i);
                        if (mdMatch) finalLabel = mdMatch[0].toUpperCase();
                        else {
                            const tagMatch = normalizedTags.find(t => t.includes('md-') || t.includes('md+') || t === 'md');
                            if (tagMatch) finalLabel = tagMatch.toUpperCase();
                        }
                    }

                    const v4 = getMappedVal('hsr_21_24', ['velocity_band4_total_distance', '0e645c24-c15e-4a2c-a2c1-20faec4c86e7'])
                    const v5 = getMappedVal('hsr_24_28', ['velocity_band5_total_distance', 'a375d4f1-02a9-4eef-852b-535c026dc5e1'])
                    const v6 = getMappedVal('hsr_plus_28', ['velocity_band6_total_distance', '6d82ed8c-fae1-48d3-b0b0-d2662799dd62'])
                    let hsrTotal = getMappedVal('hsr_total', ['hs_distance', 'total_hsr_distance', 'f677e2a5-3476-11ef-8148-06e64249fcaf'])
                    if (hsrTotal === 0 && (v4 > 0 || v5 > 0 || v6 > 0)) hsrTotal = v4 + v5 + v6

                    return {
                        player_id: internalPlayerId,
                        date: dateObj.toISOString().split('T')[0],
                        start_time: startTime,
                        session_type: isMatch ? 'match' : 'training',
                        session_label: finalLabel,
                        catapult_tags: tags,
                        total_distance: getMappedVal('total_distance', ['total_distance']),
                        max_speed: getMappedVal('max_speed', ['max_vel', 'velocity_max', 'athlete_max_velocity']),
                        player_load: getMappedVal('player_load', ['total_player_load', 'average_player_load_session', 'player_load']),
                        total_distance_min: getMappedVal('total_distance_min', ['meterage_per_minute', 'distance_per_minute', 'b28ff378-92e5-11e3-b9b6-22000af8166b']),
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
                        dive_count: getMappedVal('dive_count', ['total_dive_count', 'dive_count']),
                        dive_left_count: getMappedVal('dive_left_count', ['dive_left_count']),
                        dive_right_count: getMappedVal('dive_right_count', ['dive_right_count']),
                        dive_center_count: getMappedVal('dive_center_count', ['dive_centre_count', 'dive_center_count']),
                        dive_load_left: getMappedVal('dive_load_left', ['total_dive_load_left']),
                        dive_load_right: getMappedVal('dive_load_right', ['total_dive_load_right']),
                        dive_load_center: getMappedVal('dive_load_center', ['total_dive_load_centre', 'total_dive_load_center']),
                        impact_dive_load_left_high: getMappedVal('impact_dive_load_left_high', ['total_impact_dive_load_left_high_intensity']),
                        impact_dive_load_right_high: getMappedVal('impact_dive_load_right_high', ['total_impact_dive_load_right_high_intensity']),
                        total_jumps: getMappedVal('total_jumps', ['total_jump_count', 'total_jumps']),
                        ima_jump_count_high: getMappedVal('ima_jump_count_high', ['ima_jump_count_high_band']),
                        accel_b1_avg_efforts: getMappedVal('accel_b1_avg_efforts', ['acceleration_b1_average_efforts_session_gen_2']),
                        decel_b1_avg_efforts: getMappedVal('decel_b1_avg_efforts', ['deceleration_b1_average_efforts_session_gen_2']),
                        accel_decel_efforts: getMappedVal('accel_decel_efforts', ['accel_decel_efforts']),
                        organization_id: config.organization_id,
                        updated_at: new Date().toISOString()
                    }
                }).filter(Boolean) as ExternalLoadEntry[])

                const uniqueLoadEntries = currentLoadEntries.reduce((acc: ExternalLoadEntry[], current: ExternalLoadEntry) => {
                    const duplicate = acc.find(item =>
                        item.player_id === current.player_id &&
                        item.date === current.date &&
                        Math.abs(item.total_distance - current.total_distance) < 0.5
                    );
                    if (!duplicate) acc.push(current);
                    return acc;
                }, []);

                const { data: existingSessions } = await supabase
                    .from('external_load')
                    .select('player_id, date, total_distance, accelerations, hsr_total, start_time, red_zone, hr_max, hr_max_percent')
                    .in('player_id', uniqueLoadEntries.map((e: ExternalLoadEntry) => e.player_id))
                    .in('date', uniqueLoadEntries.map((e: ExternalLoadEntry) => e.date))

                const finalEntries = uniqueLoadEntries.filter((entry: ExternalLoadEntry) => {
                    if (!existingSessions) return true;
                    const existing = (existingSessions as any[]).find(prev =>
                        prev.player_id === entry.player_id &&
                        prev.date === entry.date &&
                        (
                            Math.abs(prev.total_distance - entry.total_distance) < 2.0 ||
                            Math.abs(prev.total_distance - entry.total_distance) / (prev.total_distance || 1) < 0.01 ||
                            (prev.start_time && entry.start_time && prev.start_time.substring(0, 5) === entry.start_time.substring(0, 5))
                        )
                    );

                    if (!existing) return true;
                    if (existing.start_time !== entry.start_time) entry.start_time = existing.start_time;
                    if (!existing.accelerations && entry.accelerations > 0) return true;
                    if (!existing.hsr_total && entry.hsr_total > 0) return true;
                    if (!existing.red_zone && entry.red_zone > 0) return true;
                    if (!existing.hr_max && entry.hr_max > 0) return true;
                    if (!existing.hr_max_percent && entry.hr_max_percent > 0) return true;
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
