
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncValdUniversal() {
    try {
        console.log('🚀 Iniciando Sincronización UNIVERSAL de VALD por Jugador...')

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
        if (!mappings || mappings.length === 0) return

        const syncFrom = '2024-01-01T00:00:00Z'
        let totalSaved = 0

        for (const mapping of mappings) {
            try {
                console.log(`\n👤 Sincronizando: ${mapping.external_name} (${mapping.external_id})`)
                await new Promise(r => setTimeout(r, 200))

                // 1. ForceFrame
                const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${mapping.external_id}&modifiedFromUtc=${syncFrom}`
                const ffRes = await fetch(ffUrl, { headers })
                if (ffRes.ok && ffRes.status !== 204) {
                    const data = await ffRes.json()
                    const tests = data.tests || []
                    if (tests.length > 0) console.log(`   🔎 Encontrados ${tests.length} tests de ForceFrame.`)
                    const records = tests.map((test: any) => ({
                        player_id: mapping.player_id,
                        test_date: test.testDateUtc?.split('T')[0],
                        test_time: test.testDateUtc.split('T')[1].split('.')[0],
                        device: 'ForceFrame',
                        test_type: 'Strength',
                        movement: test.testTypeName,
                        left_value: test.outerLeftMaxForce || test.innerLeftMaxForce || 0,
                        right_value: test.outerRightMaxForce || test.innerRightMaxForce || 0,
                        imbalance_pct: Math.abs(((test.outerLeftMaxForce - (test.outerRightMaxForce || 1)) / Math.max(test.outerLeftMaxForce, test.outerRightMaxForce || 1)) * 100),
                        raw_metrics: test,
                        organization_id: mapping.organization_id,
                        updated_at: new Date().toISOString()
                    }))
                    if (records.length > 0) {
                        console.log(`   🔎 Encontrados ${records.length} tests de ForceFrame.`)
                        for (const record of records) {
                            const { error } = await supabase.from('vald_tests').upsert(record, {
                                onConflict: 'player_id,test_date,test_time,movement'
                            })
                            if (!error) {
                                totalSaved++
                            } else if (error.message.includes('unique or exclusion constraint')) {
                                // Fallback to old constraint if new one hasn't been applied
                                const { error: oldError } = await supabase.from('vald_tests').upsert(record, {
                                    onConflict: 'player_id,test_date,test_type,device'
                                })
                                if (!oldError) totalSaved++
                                else console.error(`   ⚠️ Fallback error para ${record.test_date}:`, oldError.message)
                            } else {
                                console.error(`   ❌ Error al guardar ForceFrame (${record.test_date}):`, error.message)
                            }
                        }
                    }
                }

                // 2. ForceDecks
                const fdUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&profileId=${mapping.external_id}&modifiedFromUtc=${syncFrom}`
                const fdRes = await fetch(fdUrl, { headers })
                if (fdRes.ok && fdRes.status !== 204) {
                    const fdData = await fdRes.json()
                    const tests = fdData.tests || []
                    if (tests.length > 0) console.log(`   🔎 Encontrados ${tests.length} tests de ForceDecks.`)

                    for (const test of tests) {
                        const trialsUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/v2019q3/teams/${tenant_id}/tests/${test.testId}/trials`
                        const trialsRes = await fetch(trialsUrl, { headers })
                        if (trialsRes.ok && trialsRes.status !== 204) {
                            const trials = await trialsRes.json() as any[]
                            if (trials.length > 0) {
                                const trial = trials[0]
                                const jumpHeightMetric = trial.results?.find((r: any) => r.definition?.name?.includes('Jump Height') && r.limb === 'Trial')

                                let moveName = test.testType
                                if (moveName.includes('Countermovement Jump')) moveName = 'CMJ'
                                if (moveName.includes('Squat Jump')) moveName = 'SJ'
                                if (moveName.includes('Drop Jump')) moveName = 'DJ'

                                const record = {
                                    player_id: mapping.player_id,
                                    test_date: test.recordedDateUtc.split('T')[0],
                                    test_time: test.recordedDateUtc.split('T')[1].split('.')[0],
                                    device: 'ForceDecks',
                                    test_type: 'Jump',
                                    movement: moveName,
                                    left_value: jumpHeightMetric?.value || 0,
                                    right_value: 0,
                                    imbalance_pct: 0,
                                    raw_metrics: { ...test, trial_summary: trial.results },
                                    organization_id: mapping.organization_id,
                                    updated_at: new Date().toISOString()
                                }
                                await supabase.from('vald_tests').upsert(record, { onConflict: 'player_id,test_date,test_type,device' })
                                totalSaved++
                                console.log(`      ✅ CMJ/Jump Height: ${jumpHeightMetric?.value} cm`)
                            }
                        }
                    }
                }
            } catch (err: any) {
                console.log(`   ❌ Error en ${mapping.external_name}: ${err.message}`)
            }
        }

        console.log(`\n✨ Sincronización Finalizada. Registros: ${totalSaved}`)

    } catch (e: any) {
        console.error('Error Crítico:', e.message)
    }
}

syncValdUniversal()
