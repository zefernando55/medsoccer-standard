
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

/**
 * VALD UNIVERSAL SYNC v2
 * Implements March 2026 API Updates:
 * - New Auth URL
 * - audience: "vald-api-external"
 * - v2 Endpoints
 * - modifiedFromUtc pagination
 */
async function syncValdUniversalV2() {
    try {
        console.log('🚀 Iniciando Sincronización UNIVERSAL de VALD (versión 2026)...')

        const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
        if (!config) {
            console.error('❌ No se encontró configuración de VALD en integrations_config')
            return
        }

        const { client_id, client_secret, tenant_id } = config.credentials

        // 1. Nueva Autenticación (Marzo 2026)
        console.log('🔑 Obteniendo token de acceso...')
        const authResponse = await fetch(`https://auth.prd.vald.com/oauth/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                grant_type: 'client_credentials',
                client_id,
                client_secret,
                audience: 'vald-api-external'
            })
        })

        if (!authResponse.ok) {
            console.log('⚠️ Error con el nuevo servidor de Auth, intentando el antiguo como fallback...')
            // Fallback al antiguo mientras llega marzo 2026
            const oldAuthRes = await fetch(`https://security.valdperformance.com/connect/token`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
            })
            if (!oldAuthRes.ok) throw new Error(`Auth failed: ${await oldAuthRes.text()}`)
            var authData = await oldAuthRes.json()
        } else {
            var authData = await authResponse.json()
        }

        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

        // 2. Obtener mapeos
        const { data: mappings } = await supabase.from('player_external_mapping').select('*').eq('platform_name', 'vald')
        if (!mappings || mappings.length === 0) {
            console.log('ℹ️ No hay jugadores mapeados para VALD.')
            return
        }

        let totalSaved = 0

        for (const mapping of mappings) {
            try {
                console.log(`\n👤 Jugador: ${mapping.external_name} (${mapping.external_id})`)

                // --- FORCEFRAME (v2) ---
                await syncDeviceData(
                    'ForceFrame',
                    `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2`,
                    mapping,
                    tenant_id,
                    headers,
                    (test: any) => ({
                        player_id: mapping.player_id,
                        test_date: test.testDateUtc?.split('T')[0],
                        test_time: test.testDateUtc.split('T')[1].split('.')[0],
                        device: 'ForceFrame',
                        test_type: 'Strength',
                        movement: test.testTypeName,
                        left_value: test.outerLeftMaxForce || test.innerLeftMaxForce || 0,
                        right_value: test.outerRightMaxForce || test.innerRightMaxForce || 0,
                        imbalance_pct: calculateImbalance(test.outerLeftMaxForce || test.innerLeftMaxForce, test.outerRightMaxForce || test.innerRightMaxForce),
                        raw_metrics: test,
                        organization_id: mapping.organization_id,
                        updated_at: new Date().toISOString()
                    })
                )

                // --- FORCEDECKS (v2) ---
                await syncDeviceData(
                    'ForceDecks',
                    `https://prd-euw-api-extforcedecks.valdperformance.com/tests/v2`, // Usando v2
                    mapping,
                    tenant_id,
                    headers,
                    (test: any) => {
                        // Nota: Parseamos salto si testType es un salto
                        let moveName = test.testType || 'Unknown'
                        if (moveName.includes('Countermovement Jump')) moveName = 'CMJ'
                        if (moveName.includes('Squat Jump')) moveName = 'SJ'

                        return {
                            player_id: mapping.player_id,
                            test_date: test.recordedDateUtc?.split('T')[0],
                            test_time: test.recordedDateUtc?.split('T')[1].split('.')[0],
                            device: 'ForceDecks',
                            test_type: moveName.includes('Jump') || moveName === 'CMJ' ? 'Jump' : 'Force',
                            movement: moveName,
                            left_value: 0, // En v2 simple no vienen métricas de salto detalladas en el primer nivel, se requiere trial fetch si queremos altura
                            right_value: 0,
                            imbalance_pct: 0,
                            raw_metrics: test,
                            organization_id: mapping.organization_id,
                            updated_at: new Date().toISOString()
                        }
                    }
                )

                // --- DYNAMO (v2) ---
                await syncDeviceData(
                    'DynaMo',
                    `https://prd-euw-api-extdynamo.valdperformance.com/tests/v2`,
                    mapping,
                    tenant_id,
                    headers,
                    (test: any) => ({
                        player_id: mapping.player_id,
                        test_date: test.testDateUtc?.split('T')[0],
                        test_time: test.testDateUtc.split('T')[1].split('.')[0],
                        device: 'DynaMo',
                        test_type: 'Strength',
                        movement: test.testTypeName,
                        left_value: test.leftMax || 0,
                        right_value: test.rightMax || 0,
                        imbalance_pct: calculateImbalance(test.leftMax, test.rightMax),
                        raw_metrics: test,
                        organization_id: mapping.organization_id,
                        updated_at: new Date().toISOString()
                    })
                )

            } catch (err: any) {
                console.log(`   ❌ Error sincronizando ${mapping.external_name}: ${err.message}`)
            }
        }

        console.log(`\n✨ Sincronización Finalizada.`)

    } catch (e: any) {
        console.error('❌ Error Crítico:', e.message)
    }
}

/**
 * Función genérica para sincronizar cualquier dispositivo VALD con paginación v2
 */
async function syncDeviceData(deviceName: string, baseUrl: string, mapping: any, tenant_id: string, headers: any, mapper: Function) {
    let syncFrom = '2024-01-01T00:00:00Z'
    let hasMore = true
    let pageCount = 0

    console.log(`   🔍 Sincronizando ${deviceName}...`)

    while (hasMore && pageCount < 10) { // Límite de seguridad
        const url = `${baseUrl}?tenantId=${tenant_id}&profileId=${mapping.external_id}&modifiedFromUtc=${syncFrom}`
        const res = await fetch(url, { headers })

        if (!res.ok || res.status === 204) {
            hasMore = false
            break
        }

        const data = await res.json()
        const tests = data.tests || []

        if (tests.length === 0) {
            hasMore = false
            break
        }

        console.log(`      📄 Página ${pageCount + 1}: ${tests.length} registros.`)

        const records = tests.map((t: any) => mapper(t))

        for (const record of records) {
            const { error } = await supabase.from('vald_tests').upsert(record, {
                onConflict: 'player_id,test_date,test_time,movement'
            })
            if (error) console.error(`      ❌ Error UPSERT: ${error.message}`)
        }

        // Para la siguiente página, usamos la fecha de modificación del último registro
        const lastTest = tests[tests.length - 1]
        const lastModified = lastTest.modifiedDateUtc || lastTest.modifiedAtUtc || lastTest.testDateUtc

        if (lastModified === syncFrom) {
            hasMore = false // Evitar bucle infinito si la fecha no cambia
        } else {
            syncFrom = lastModified
            pageCount++
        }

        // Pequeño delay para rate limiting
        await new Promise(r => setTimeout(r, 100))
    }
}

function calculateImbalance(l: number, r: number) {
    if (!l && !r) return 0
    const left = l || 0
    const right = r || 0
    if (left === 0 && right === 0) return 0
    return Math.abs(((left - right) / Math.max(left, right)) * 100)
}

syncValdUniversalV2()
