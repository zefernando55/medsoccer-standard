import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

/**
 * POST /api/sync/statsports
 * Syncs external load data from STATSports Pro Series API
 * for the current organization (last 30 days, in 7-day blocks).
 */
export async function POST() {
    try {
        const supabase = await createClient()
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

        const { data: profile } = await supabase
            .from('profiles')
            .select('current_organization_id')
            .eq('id', user.id)
            .single()

        const orgId = profile?.current_organization_id
        if (!orgId) return NextResponse.json({ error: 'Sin organización' }, { status: 400 })

        // Config STATSports para esta org
        const { data: config } = await supabase
            .from('integrations_config')
            .select('credentials')
            .eq('platform', 'statsports')
            .eq('organization_id', orgId)
            .maybeSingle()

        if (!config?.credentials?.api_key) {
            return NextResponse.json({ error: 'No hay API Key de STATSports configurada.' }, { status: 400 })
        }

        const apiKey = config.credentials.api_key as string
        const baseUrl = 'https://statsportsproseries.com/thirdpartyapi/api/thirdPartyData'

        // Mapeos de jugadores para esta org
        const { data: mappings } = await supabase
            .from('player_external_mapping')
            .select('player_id, external_id')
            .eq('platform_name', 'statsports')

        if (!mappings || mappings.length === 0) {
            return NextResponse.json({ error: 'No hay mapeos de STATSports. Configura el mapeo de jugadores primero.' }, { status: 400 })
        }

        const playerMap = new Map<string, string>()
        mappings.forEach(m => playerMap.set(m.external_id, m.player_id))

        function normalize(str: string): string {
            return (str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
        }

        // Obtener sesiones en bloques de 7 días (últimos 30 días)
        const toDate = new Date()
        const fromDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        let totalSaved = 0
        let totalSessions = 0

        const cur = new Date(fromDate)
        while (cur < toDate) {
            const blockEnd = new Date(cur)
            blockEnd.setDate(blockEnd.getDate() + 6)
            if (blockEnd > toDate) blockEnd.setTime(toDate.getTime())

            const start = cur.toISOString().split('T')[0]
            const end = blockEnd.toISOString().split('T')[0]

            try {
                const res = await fetch(`${baseUrl}/getFullSessionsByDateRange`, {
                    method: 'POST',
                    headers: {
                        'X-Api-Key': apiKey,
                        'api-version': '7',
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ thirdPartyApiId: apiKey, sessionStartDate: start, sessionEndDate: end })
                })

                if (!res.ok) { cur.setDate(cur.getDate() + 7); continue }
                const text = await res.text()
                if (!text || text.trim() === '') { cur.setDate(cur.getDate() + 7); continue }
                const sessions = JSON.parse(text)
                if (!Array.isArray(sessions)) { cur.setDate(cur.getDate() + 7); continue }

                totalSessions += sessions.length

                for (const session of sessions) {
                    const details = session.sessionDetails || {}
                    const sessionDate = (details.sessionDate || '').split('T')[0]
                    const sessionPlayers = session.sessionPlayers || []

                    if (!sessionDate || sessionPlayers.length === 0) continue

                    const records: any[] = []

                    for (const sp of sessionPlayers) {
                        const playerInfo = sp.playerDetails || sp.player || {}
                        const drills = sp.drills || []
                        if (drills.length === 0) continue

                        const drillKpi = drills[0]?.drillKpi || {}
                        const lastName = normalize(playerInfo.lastName || '')
                        const firstName = normalize(playerInfo.firstName || '')
                        const key = `${lastName}_${firstName}`
                        const playerId = playerMap.get(key)

                        if (!playerId || !drillKpi.distanceTotal) continue

                        const startTimeRaw = details.startTime || ''
                        const startTime = startTimeRaw.includes('T')
                            ? startTimeRaw.split('T')[1]?.substring(0, 8) || '00:00:00'
                            : startTimeRaw.substring(0, 8) || '00:00:00'

                        const sessionType = (details.sessionType || '').toLowerCase()
                        const isMatch = sessionType.includes('match day') && !sessionType.includes('-')

                        const maxSpeedKmh = (drillKpi.maxSpeed || 0) * 3.6
                        const accelsZ3plus = (drillKpi.accelerationsZ3Rel || 0) + (drillKpi.accelerationsZ4Rel || 0) + (drillKpi.accelerationsZ5Rel || 0) + (drillKpi.accelerationsZ6Rel || 0)
                        const decelsZ3plus = (drillKpi.decelerationsZ3Rel || 0) + (drillKpi.decelerationsZ4Rel || 0) + (drillKpi.decelerationsZ5Rel || 0) + (drillKpi.decelerationsZ6Rel || 0)
                        const hsrTotal = drillKpi.highSpeedRunningAbs > 0 ? drillKpi.highSpeedRunningAbs : (drillKpi.distanceZ4Abs || 0) + (drillKpi.distanceZ5Abs || 0) + (drillKpi.distanceZ6Abs || 0)

                        records.push({
                            player_id: playerId,
                            date: sessionDate,
                            start_time: startTime,
                            session_type: isMatch ? 'match' : 'training',
                            total_distance: Math.round(drillKpi.distanceTotal || 0),
                            max_speed: Math.round(maxSpeedKmh * 100) / 100,
                            player_load: Math.round((drillKpi.emd || drillKpi.dsl || 0) * 10) / 10,
                            total_distance_min: Math.round((drillKpi.distancePerMin || 0) * 10) / 10,
                            hsr_total: Math.round(hsrTotal),
                            hsr_21_24: Math.round(drillKpi.distanceZ3Abs || 0),
                            hsr_24_28: Math.round(drillKpi.distanceZ4Abs || 0),
                            hsr_plus_28: Math.round((drillKpi.distanceZ5Abs || 0) + (drillKpi.distanceZ6Abs || 0)),
                            hsr_efforts: drillKpi.sprints || 0,
                            accelerations: accelsZ3plus,
                            decelerations: decelsZ3plus,
                            hmld: Math.round(drillKpi.hmld || 0),
                            hr_max: Math.round(drillKpi.maxHeartrate || 0),
                            hr_max_percent: drillKpi.averageHeartRate ? Math.round((drillKpi.averageHeartRate / 220) * 100) : 0,
                            red_zone: Math.round((drillKpi.timeInRedZoneAbs || 0) / 60 * 10) / 10,
                            running_imbalance: Math.round((drillKpi.runningSymmetry || 0) * 10) / 10,
                            updated_at: new Date().toISOString()
                        })
                    }

                    if (records.length > 0) {
                        const { error } = await supabase
                            .from('external_load')
                            .upsert(records, { onConflict: 'player_id,date,start_time' })
                        if (!error) totalSaved += records.length
                    }
                }
            } catch {
                // Skip failed blocks
            }

            cur.setDate(cur.getDate() + 7)
            await new Promise(r => setTimeout(r, 400))
        }

        // Actualizar last_sync_at
        await supabase
            .from('integrations_config')
            .update({ last_sync_at: new Date().toISOString() })
            .eq('platform', 'statsports')
            .eq('organization_id', orgId)

        return NextResponse.json({
            success: true,
            syncedCount: totalSaved,
            totalFound: totalSessions,
            message: `STATSports: ${totalSaved} registros sincronizados de ${totalSessions} sesiones.`
        })
    } catch (error: any) {
        console.error('[STATSports sync] Error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
