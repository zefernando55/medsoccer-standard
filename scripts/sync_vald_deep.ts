
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncValdDeep() {
    try {
        console.log('🚀 Iniciando Sincronización PROFUNDA de VALD...')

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

        console.log(`📊 Sincronizando tests para ${mappings.length} jugadores mapeados...`)
        let totalSaved = 0
        const modifiedFromUtc = '2020-01-01T00:00:00Z'

        for (const mapping of mappings) {
            const athleteId = mapping.external_id
            console.log(`👤 Jugador: ${mapping.external_name || mapping.player_id}`)

            const systems = [
                { name: 'ForceFrame', url: `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${athleteId}&modifiedFromUtc=${modifiedFromUtc}` },
                { name: 'ForceDecks', url: `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&profileId=${athleteId}&modifiedFromUtc=${modifiedFromUtc}` }
            ]

            for (const system of systems) {
                try {
                    const res = await fetch(system.url, { headers })
                    if (res.ok) {
                        const data = await res.json()
                        const tests = data.tests || data.data || (Array.isArray(data) ? data : [])

                        if (tests.length > 0) {
                            console.log(`   ✅ ${system.name}: Encontrados ${tests.length} tests`)

                            const testsToSave = tests.map((test: any) => {
                                let left = 0, right = 0, imbalance = 0, type = 'Strength', movement = '', device = system.name

                                if (system.name === 'ForceFrame') {
                                    left = test.outerLeftMaxForce || test.innerLeftMaxForce || 0
                                    right = test.outerRightMaxForce || test.innerRightMaxForce || 0
                                    imbalance = Math.abs(((left - right) / Math.max(left, right || 1)) * 100)
                                    movement = test.testTypeName
                                } else if (system.name === 'ForceDecks') {
                                    left = test.leftMaxForce || 0
                                    right = test.rightMaxForce || 0
                                    imbalance = test.asymmetry || 0
                                    movement = test.testTypeName || test.testType
                                }

                                const testDate = (test.testDateUtc || test.test_date || test.date || test.recordedDateUtc)
                                if (!testDate) return null

                                return {
                                    player_id: mapping.player_id,
                                    test_date: testDate.split('T')[0],
                                    test_time: testDate.split('T')[1]?.split('.')[0] || '00:00:00',
                                    device: device,
                                    test_type: type,
                                    movement: movement || 'General',
                                    position: test.testPositionName || test.position || '',
                                    direction: test.direction || '',
                                    left_value: left,
                                    right_value: right,
                                    imbalance_pct: imbalance,
                                    raw_metrics: test,
                                    updated_at: new Date().toISOString()
                                }
                            }).filter(Boolean)

                            for (const record of testsToSave) {
                                const { error } = await supabase.from('vald_tests').upsert(record, {
                                    onConflict: 'player_id, test_date, test_time, movement'
                                })
                                if (!error) totalSaved++
                                else {
                                    console.error(`      ❌ Errror al guardar test:`, error.message)
                                }
                            }
                        }
                    } else {
                        // console.log(`   ❌ ${system.name} falló: ${res.status}`)
                    }
                } catch (e: any) {
                    // console.error(`   ❌ Error en ${system.name}:`, e.message)
                }
            }
        }

        console.log(`\n✨ Sincronización PROFUNDA finalizada. Registros procesados: ${totalSaved}`)
    } catch (error: any) {
        console.error('❌ Error Crítico:', error.message)
    }
}

syncValdDeep()
