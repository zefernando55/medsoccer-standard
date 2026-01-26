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

        // 3. Obtener Actividades (Últimos 3 días para sync diario)
        const syncFrom = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

        const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${syncFrom}&limit=10`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })

        if (!activitiesRes.ok) throw new Error(`Catapult API Error: ${activitiesRes.status}`)
        const activities = await activitiesRes.json() as any[]

        let totalRecordsCreated = 0

        // 4. Procesar Actividades y sus Estadísticas
        for (const activity of activities) {
            const statsBody = {
                filters: [{ name: 'activity_id', values: [activity.id], comparison: '=' }],
                group_by: ['athlete'],
                parameters: ['total_distance', 'velocity_max', 'player_load', 'distance_per_minute'],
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

                const loadEntries = athleteStats.map((stat: any) => {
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

                if (loadEntries.length > 0) {
                    const { error } = await supabase.from('external_load').upsert(loadEntries, {
                        onConflict: 'player_id, date, session_type'
                    })
                    if (!error) totalRecordsCreated += loadEntries.length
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
