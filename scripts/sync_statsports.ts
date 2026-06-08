/**
 * sync_statsports.ts
 * Sincroniza datos de carga externa desde STATSports Pro Series
 * hacia la tabla external_load de Medsoccer Pro.
 * 
 * IMPORTANTE: Solo sincroniza jugadores de la org USL Dunkerque.
 * NO toca Catapult ni ninguna otra integración.
 * 
 * Uso: npx ts-node scripts/sync_statsports.ts
 * 
 * Métricas mapeadas:
 *   distanceTotal         → total_distance (m)
 *   distancePerMin        → total_distance_min (m/min)
 *   maxSpeed * 3.6        → max_speed (km/h)
 *   emd / dsl             → player_load
 *   hmld                  → hmld (m)
 *   highSpeedRunningAbs   → hsr_total (m)
 *   distanceZ3Abs         → hsr_21_24 (m) ~14-20 km/h
 *   distanceZ4Abs         → hsr_24_28 (m) ~20-25 km/h
 *   distanceZ5+Z6Abs      → hsr_plus_28 (m) >25 km/h
 *   accelZ3+              → accelerations (>3 m/s²)
 *   decelZ3+              → decelerations (>3 m/s²)
 *   maxHeartrate          → hr_max (bpm)
 *   timeInRedZoneAbs/60   → red_zone (min)
 *   runningSymmetry       → running_imbalance
 */

import * as dotenv from 'dotenv'
import { createClient } from '@supabase/supabase-js'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const BASE_URL = 'https://statsportsproseries.com/thirdpartyapi/api/thirdPartyData'
const API_VERSION = '7'

function buildHeaders(apiKey: string) {
    return {
        'X-Api-Key': apiKey,
        'api-version': API_VERSION,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    }
}

function normalize(str: string): string {
    return (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
}

// Convertir drillKpi de STATSports al schema de external_load
function mapDrillToRecord(drillKpi: any, sessionDetails: any, playerId: string): any {
    const sessionDate = (sessionDetails.sessionDate || '').split('T')[0]
    const startTimeRaw = sessionDetails.startTime || ''
    const startTime = startTimeRaw.includes('T')
        ? startTimeRaw.split('T')[1]?.substring(0, 8) || '00:00:00'
        : (startTimeRaw.length >= 8 ? startTimeRaw.substring(0, 8) : '00:00:00')

    const sessionType = (sessionDetails.sessionType || '').toLowerCase()
    const isMatch = sessionType.includes('match day') && !sessionType.includes('-')

    // Velocidad: STATSports en m/s → km/h
    const maxSpeedKmh = (drillKpi.maxSpeed || 0) * 3.6

    // Aceleraciones zona 3+ (>3 m/s²)
    const accelsZ3plus =
        (drillKpi.accelerationsZ3Rel || 0) +
        (drillKpi.accelerationsZ4Rel || 0) +
        (drillKpi.accelerationsZ5Rel || 0) +
        (drillKpi.accelerationsZ6Rel || 0)

    const decelsZ3plus =
        (drillKpi.decelerationsZ3Rel || 0) +
        (drillKpi.decelerationsZ4Rel || 0) +
        (drillKpi.decelerationsZ5Rel || 0) +
        (drillKpi.decelerationsZ6Rel || 0)

    // HSR: zona 4+ (>~19 km/h) como equivalente a >21 km/h de Catapult
    const hsrTotal = drillKpi.highSpeedRunningAbs > 0
        ? drillKpi.highSpeedRunningAbs
        : (drillKpi.distanceZ4Abs || 0) + (drillKpi.distanceZ5Abs || 0) + (drillKpi.distanceZ6Abs || 0)

    return {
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
        hr_max_percent: drillKpi.averageHeartRate
            ? Math.round((drillKpi.averageHeartRate / 220) * 100)
            : 0,

        red_zone: Math.round((drillKpi.timeInRedZoneAbs || 0) / 60 * 10) / 10,
        running_imbalance: Math.round((drillKpi.runningSymmetry || drillKpi.stepBalance || 0) * 10) / 10,

        updated_at: new Date().toISOString()
    }
}

// Obtener sesiones por rango con reintentos (máx 7 días por llamada según la API)
async function getSessionsByRange(apiKey: string, start: string, end: string): Promise<any[]> {
    const MAX_RETRIES = 4
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
            const res = await fetch(`${BASE_URL}/getFullSessionsByDateRange`, {
                method: 'POST',
                headers: buildHeaders(apiKey),
                body: JSON.stringify({ thirdPartyApiId: apiKey, sessionStartDate: start, sessionEndDate: end })
            })
            if (!res.ok) {
                const backoff = attempt * 2000
                console.log(`   ⚠️  HTTP ${res.status} (intento ${attempt}/${MAX_RETRIES}), reintentando en ${backoff/1000}s...`)
                if (attempt < MAX_RETRIES) { await new Promise(r => setTimeout(r, backoff)); continue }
                console.error(`   ❌ Error bloque ${start}→${end}: HTTP ${res.status} tras ${MAX_RETRIES} intentos`)
                return []
            }
            const text = await res.text()
            if (!text || text.trim() === '') return []
            try {
                const data = JSON.parse(text)
                return Array.isArray(data) ? data : []
            } catch {
                console.log(`   ℹ️  Respuesta no-JSON (${start}→${end}): ${text.substring(0, 80)}`)
                return []
            }
        } catch (err: any) {
            const backoff = attempt * 2000
            console.log(`   ⚠️  Error de red (intento ${attempt}/${MAX_RETRIES}): ${err.message}, reintentando en ${backoff/1000}s...`)
            if (attempt < MAX_RETRIES) await new Promise(r => setTimeout(r, backoff))
        }
    }
    return []
}

async function getAllSessions(apiKey: string, fromDate: Date, toDate: Date): Promise<any[]> {
    const all: any[] = []
    const cur = new Date(fromDate)

    while (cur < toDate) {
        const blockEnd = new Date(cur)
        blockEnd.setDate(blockEnd.getDate() + 6)
        if (blockEnd > toDate) blockEnd.setTime(toDate.getTime())

        const start = cur.toISOString().split('T')[0]
        const end = blockEnd.toISOString().split('T')[0]

        console.log(`   📡 ${start} → ${end}`)
        const sessions = await getSessionsByRange(apiKey, start, end)
        all.push(...sessions)

        cur.setDate(cur.getDate() + 7)
        await new Promise(r => setTimeout(r, 400))
    }

    return all
}

async function main() {
    console.log('🚀 Sincronización STATSports → Medsoccer Pro')
    console.log('   Organización: USL Dunkerque (solo)')
    console.log('   Catapult y otras integraciones NO se modifican\n')
    console.log('='.repeat(55))

    // 1. Configuración STATSports (vinculada a Dunkerque)
    const { data: config } = await supabase
        .from('integrations_config')
        .select('credentials, organization_id')
        .eq('platform', 'statsports')
        .single()

    if (!config?.credentials?.api_key) {
        console.error('❌ No hay config de STATSports. Ejecuta primero:')
        console.error('   npx ts-node scripts/map_statsports_dunkerque.ts')
        return
    }

    const apiKey = config.credentials.api_key as string
    const orgId = config.organization_id
    console.log(`✅ API Key lista | Org: ${orgId || 'global'}`)

    // 2. Mapeos de jugadores (solo STATSports)
    const { data: mappings } = await supabase
        .from('player_external_mapping')
        .select('player_id, external_id, external_name')
        .eq('platform_name', 'statsports')

    if (!mappings || mappings.length === 0) {
        console.error('❌ Sin mapeos STATSports. Ejecuta primero:')
        console.error('   npx ts-node scripts/map_statsports_dunkerque.ts')
        return
    }

    console.log(`✅ ${mappings.length} jugadores mapeados:`)
    mappings.forEach(m => console.log(`   - ${m.external_name} → player_id: ${m.player_id}`))

    // Índice: external_id → player_id
    // external_id = "apellido_nombre" normalizado
    const playerMap = new Map<string, string>()
    for (const m of mappings) {
        playerMap.set(m.external_id, m.player_id)
    }

    // 3. Obtener sesiones (últimos 30 días en bloques de 7)
    const toDate = new Date()
    const fromDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    console.log(`\n📅 Rango: ${fromDate.toISOString().split('T')[0]} → ${toDate.toISOString().split('T')[0]}`)
    console.log('   (bloques de 7 días por límite de la API)\n')

    const allSessions = await getAllSessions(apiKey, fromDate, toDate)
    console.log(`\n📊 Sesiones encontradas: ${allSessions.length}`)

    // 4. Procesar cada sesión
    let totalSaved = 0
    let totalSkipped = 0

    for (const session of allSessions) {
        const details = session.sessionDetails || {}
        const sessionDate = (details.sessionDate || '').split('T')[0]
        const sessionPlayers = session.sessionPlayers || []

        if (!sessionDate || sessionPlayers.length === 0) continue

        console.log(`\n🏃 ${sessionDate} | ${details.sessionType} | ${sessionPlayers.length} jugadores`)

        const records: any[] = []

        for (const sp of sessionPlayers) {
            // La API v7 usa "playerDetails" (no "player") como clave
            const playerInfo = sp.playerDetails || sp.player || {}
            const drills = sp.drills || []
            if (drills.length === 0) continue

            const mainDrill = drills[0]
            const drillKpi = mainDrill?.drillKpi || {}

            // Construir la clave external_id: "apellido_nombre" normalizado
            const lastName = normalize(playerInfo.lastName || playerInfo.displayName || '')
            const firstName = normalize(playerInfo.firstName || '')
            const key = `${lastName}_${firstName}`

            const playerId = playerMap.get(key)

            if (!playerId) {
                // Este jugador no es de Dunkerque → ignorar (normal, hay 25 jugadores en STATSports)
                continue
            }

            const record = mapDrillToRecord(drillKpi, details, playerId)

            if (record.total_distance > 0) {
                records.push(record)
                console.log(`   ✅ ${playerInfo.displayName || playerInfo.lastName || key}: ${record.total_distance}m | ${record.max_speed}km/h | HMLD:${record.hmld}m | Acc:${record.accelerations} Dec:${record.decelerations}`)
            }
        }

        // Upsert en external_load
        if (records.length > 0) {
            const { error } = await supabase
                .from('external_load')
                .upsert(records, { onConflict: 'player_id, date, start_time' })

            if (error) {
                console.error(`   ❌ Error Supabase: ${error.message}`)
            } else {
                totalSaved += records.length
            }
        } else {
            // No hay jugadores de Dunkerque en esta sesión → silencio
        }
    }

    // 5. Actualizar last_sync_at
    await supabase
        .from('integrations_config')
        .update({ last_sync_at: new Date().toISOString() })
        .eq('platform', 'statsports')

    // 6. Resumen
    console.log('\n' + '='.repeat(55))
    console.log('✨ Sincronización STATSports Completada')
    console.log(`   ✅ Registros guardados: ${totalSaved}`)
    console.log(`   ℹ️  Jugadores ignorados (otros equipos): normal`)
    if (totalSaved === 0) {
        console.log('\n⚠️  0 registros guardados. Posibles causas:')
        console.log('   - BARDELI y ROBINET no participaron en sesiones de los últimos 30 días')
        console.log('   - Verificar con: npx ts-node scripts/explore_statsports_api.ts')
    }
    console.log('='.repeat(55))
}

main().catch(console.error)
