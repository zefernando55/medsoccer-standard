
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncValdFinal() {
    try {
        console.log('🚀 Iniciando Sincronización DEFINITIVA de VALD...')

        const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
        const { client_id, client_secret, tenant_id } = config.credentials

        const authResponse = await fetch(`https://security.valdperformance.com/connect/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
        })
        const authData = await authResponse.json()
        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

        const { data: mappings } = await supabase.from('player_external_mapping').select('*').eq('platform_name', 'vald')
        if (!mappings || mappings.length === 0) {
            console.log('⚠️ No hay jugadores mapeados.')
            return
        }

        console.log(`📊 Procesando a ${mappings.length} jugadores...`)
        let totalInserted = 0

        for (const mapping of mappings) {
            const athleteId = mapping.external_id
            console.log(`👤 Jugador: ${mapping.external_name || mapping.player_id}`)

            // 1. Limpiar datos viejos de este jugador para evitar conflictos de índice
            await supabase.from('vald_tests').delete().eq('player_id', mapping.player_id)

            const systems = [
                { name: 'ForceFrame', url: `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${athleteId}&modifiedFromUtc=2020-01-01T00:00:00Z` },
                { name: 'ForceDecks', url: `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&profileId=${athleteId}&modifiedFromUtc=2020-01-01T00:00:00Z` }
            ]

            for (const system of systems) {
                try {
                    const res = await fetch(system.url, { headers })
                    if (!res.ok) continue

                    const data = await res.json()
                    const tests = data.tests || data.data || (Array.isArray(data) ? data : [])

                    if (tests.length > 0) {
                        const records = tests.map((test: any) => {
                            let left = 0, right = 0, imbalance = 0, movement = test.testTypeName || test.testType || 'General'

                            if (system.name === 'ForceFrame') {
                                left = test.outerLeftMaxForce || test.innerLeftMaxForce || 0
                                right = test.outerRightMaxForce || test.innerRightMaxForce || 0
                                imbalance = Math.abs(((left - right) / Math.max(left, right || 1)) * 100)
                            } else {
                                left = test.leftMaxForce || 0
                                right = test.rightMaxForce || 0
                                imbalance = test.asymmetry || 0
                            }

                            const tDate = (test.testDateUtc || test.recordedDateUtc || test.date)
                            if (!tDate) return null

                            return {
                                player_id: mapping.player_id,
                                test_date: tDate.split('T')[0],
                                test_time: tDate.split('T')[1]?.split('.')[0] || '00:00:00',
                                device: system.name,
                                test_type: 'Strength',
                                movement: movement,
                                position: test.testPositionName || test.position || '',
                                direction: test.direction || '',
                                left_value: left,
                                right_value: right,
                                imbalance_pct: imbalance,
                                raw_metrics: test,
                                updated_at: new Date().toISOString()
                            }
                        }).filter(Boolean)

                        if (records.length > 0) {
                            const { error } = await supabase.from('vald_tests').insert(records)
                            if (!error) {
                                totalInserted += records.length
                                console.log(`   ✅ ${system.name}: Guardados ${records.length} tests`)
                            } else {
                                console.error(`   ❌ Error en ${system.name}:`, error.message)
                            }
                        }
                    }
                } catch (e) { }
            }
        }

        console.log(`\n✨ Sincronización terminada. Total registros nuevos: ${totalInserted}`)

        // Reporte Final de Jugadores con Datos
        const { data: finalCount } = await supabase.from('vald_tests').select('player_id')
        const uniquePlayers = new Set(finalCount?.map(p => p.player_id))
        console.log(`📊 RESUMEN FINAL: ${uniquePlayers.size} jugadores tienen ahora datos de VALD.`)

    } catch (error: any) {
        console.error('Error Crítico:', error.message)
    }
}

syncValdFinal()
