/**
 * explore_statsports_api.ts
 * Explorar la API de STATSports Pro Series
 * 
 * Uso: npx ts-node scripts/explore_statsports_api.ts
 * 
 * API Docs: https://statsportsproseries.com/thirdpartyapi/
 * Auth: Header X-Api-Key + api-version: 7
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

async function getStatSportsConfig() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'statsports')
        .single()

    if (!config?.credentials?.api_key) {
        throw new Error('❌ No se encontró la configuración de STATSports en integrations_config')
    }
    return config.credentials.api_key as string
}

function buildHeaders(apiKey: string) {
    return {
        'X-Api-Key': apiKey,
        'api-version': API_VERSION,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    }
}

async function testConnection(apiKey: string) {
    console.log('\n🔗 Probando conexión con STATSports...')
    const res = await fetch(`${BASE_URL}/test`, {
        headers: buildHeaders(apiKey)
    })
    if (res.ok) {
        const data = await res.text()
        console.log(`   ✅ Conexión exitosa: ${data}`)
        return true
    } else {
        console.error(`   ❌ Error conexión: HTTP ${res.status}`)
        return false
    }
}

async function getAvailableMetrics(apiKey: string) {
    console.log('\n📊 Métricas disponibles...')
    const res = await fetch(`${BASE_URL}/getAvailableMetrics`, {
        headers: buildHeaders(apiKey)
    })
    if (!res.ok) {
        console.error(`   ❌ Error: HTTP ${res.status}`)
        return []
    }
    const metrics = await res.json() as string[]
    console.log(`   ✅ ${metrics.length} métricas disponibles`)
    
    // Agrupar por categoría
    const groups: Record<string, string[]> = {}
    const categories = ['Distance', 'Speed', 'Heart', 'Acceleration', 'Deceleration', 'Metabolic', 'Hmld', 'Hsr', 'Impact', 'Sprint']
    for (const metric of metrics) {
        const cat = categories.find(c => metric.toLowerCase().includes(c.toLowerCase())) || 'Other'
        if (!groups[cat]) groups[cat] = []
        groups[cat].push(metric)
    }
    
    for (const [cat, items] of Object.entries(groups)) {
        console.log(`\n   📂 ${cat} (${items.length}):`)
        items.slice(0, 5).forEach(m => console.log(`      - ${m}`))
        if (items.length > 5) console.log(`      ... y ${items.length - 5} más`)
    }
    
    return metrics
}

async function getPlayerDetails(apiKey: string, sessionDate: string) {
    console.log(`\n👥 Jugadores en sesión ${sessionDate}...`)
    const res = await fetch(`${BASE_URL}/getPlayerDetails`, {
        method: 'POST',
        headers: buildHeaders(apiKey),
        body: JSON.stringify({
            thirdPartyApiId: apiKey,
            sessionDate
        })
    })
    
    if (!res.ok) {
        const txt = await res.text()
        console.error(`   ❌ Error: HTTP ${res.status} - ${txt}`)
        return []
    }
    
    const players = await res.json() as any[]
    console.log(`   ✅ ${players.length} jugadores encontrados`)
    
    for (const p of players.slice(0, 10)) {
        console.log(`\n   👤 ${p.displayName} (${p.firstName} ${p.lastName})`)
        console.log(`      Squad: ${p.activeSquadName} | Posición: ${p.primaryPosition}`)
        console.log(`      DOB: ${p.dateOfBirth?.split('T')[0]} | Altura: ${p.height}m | Peso: ${p.weight}kg`)
        console.log(`      Vel. Máx: ${p.maxSpeed?.toFixed(2)} m/s | Acc: ${p.maxAccel} | Dec: ${p.maxDecel}`)
        console.log(`      customPlayerId: "${p.customPlayerId}"`)
    }
    if (players.length > 10) {
        console.log(`\n   ... y ${players.length - 10} más`)
    }
    
    return players
}

async function getSessionsByDateRange(apiKey: string, startDate: string, endDate: string) {
    console.log(`\n📅 Sesiones del ${startDate} al ${endDate}...`)
    const res = await fetch(`${BASE_URL}/getFullSessionsByDateRange`, {
        method: 'POST',
        headers: buildHeaders(apiKey),
        body: JSON.stringify({
            thirdPartyApiId: apiKey,
            sessionStartDate: startDate,
            sessionEndDate: endDate
        })
    })
    
    if (!res.ok) {
        const txt = await res.text()
        console.error(`   ❌ Error: HTTP ${res.status} - ${txt}`)
        return []
    }
    
    const sessions = await res.json() as any[]
    if (!Array.isArray(sessions)) {
        console.log(`   ℹ️ Respuesta: ${JSON.stringify(sessions)}`)
        return []
    }
    
    console.log(`   ✅ ${sessions.length} sesiones encontradas`)
    
    for (const session of sessions) {
        const details = session.sessionDetails || session
        const players = session.sessionPlayers || []
        console.log(`\n   🏃 Sesión: ${details.sessionDate?.split('T')[0]} | Tipo: ${details.sessionType}`)
        console.log(`      Hora: ${details.startTime?.split('T')[1]?.substring(0, 8) || 'N/A'}`)
        console.log(`      Jugadores: ${players.length}`)
        
        if (players.length > 0) {
            const p = players[0]
            const playerInfo = p.player || {}
            const drills = p.drills || []
            const drill = drills[0]?.drillKpi || {}
            console.log(`      Ejemplo jugador: ${playerInfo.displayName || playerInfo.lastName}`)
            console.log(`        Distancia: ${drill.distanceTotal?.toFixed(0) || 0} m`)
            console.log(`        Vel. Máx: ${drill.maxSpeed?.toFixed(2) || 0} m/s`)
            console.log(`        HMLD: ${drill.hmld?.toFixed(0) || 0} m`)
            console.log(`        Acels (Z3+): ${drill.accelerationsZ3Rel || 0}`)
            console.log(`        Decels (Z3+): ${drill.decelerationsZ3Rel || 0}`)
        }
    }
    
    return sessions
}

async function main() {
    console.log('🚀 Explorando STATSports Pro Series API\n')
    console.log('='.repeat(50))
    
    let apiKey: string
    try {
        apiKey = await getStatSportsConfig()
        console.log(`✅ API Key cargada desde Supabase`)
    } catch (e: any) {
        console.log(`⚠️ ${e.message}`)
        console.log(`   Usando API Key de entorno...`)
        apiKey = '1e3c6f15-5efc-4f2f-6f13-08deab7bc2ed'
    }
    
    const ok = await testConnection(apiKey)
    if (!ok) {
        console.error('No se puede continuar sin conexión.')
        return
    }
    
    await getAvailableMetrics(apiKey)
    
    // Última semana
    const today = new Date()
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const todayStr = today.toISOString().split('T')[0]
    const weekAgoStr = weekAgo.toISOString().split('T')[0]
    
    const sessions = await getSessionsByDateRange(apiKey, weekAgoStr, todayStr)
    
    // Si hay sesiones, explorar jugadores de la más reciente
    if (sessions.length > 0) {
        const latestSession = sessions[0]
        const sessionDate = (latestSession.sessionDetails?.sessionDate || latestSession.sessionDate || '').split('T')[0]
        if (sessionDate) {
            await getPlayerDetails(apiKey, sessionDate)
        }
    }
    
    console.log('\n' + '='.repeat(50))
    console.log('✨ Exploración completada.')
    console.log('\n📌 PRÓXIMOS PASOS:')
    console.log('   1. Ejecuta: npx ts-node scripts/list_statsports_players.ts')
    console.log('   2. Mapea jugadores con: npx ts-node scripts/auto_map_statsports.ts')
    console.log('   3. Sincroniza datos con: npx ts-node scripts/sync_statsports.ts')
}

main().catch(console.error)
