
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncValdFull() {
    try {
        console.log('🚀 Iniciando Sincronización COMPLETA de VALD (ForceFrame, ForceDecks, DynaMo)...')

        const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
        if (!config) throw new Error('No vald config found')
        const { client_id, client_secret, tenant_id } = config.credentials

        const authResponse = await fetch(`https://security.valdperformance.com/connect/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
        })
        const authData = await authResponse.json()
        if (!authData.access_token) throw new Error('Failed to get VALD token')
        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

        const { data: mappings } = await supabase.from('player_external_mapping').select('*').eq('platform_name', 'vald')
        if (!mappings || mappings.length === 0) {
            console.log('No players mapped to VALD.')
            return
        }

        const syncFrom = '2024-01-01T00:00:00Z'
        let totalSaved = 0

        for (const mapping of mappings) {
            try {
                console.log(`\n👤 Jugador: ${mapping.external_name} (${mapping.external_id})`)
                await new Promise(r => setTimeout(r, 100))

                // --- 1. FORCEFRAME ---
                const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${mapping.external_id}&modifiedFromUtc=${syncFrom}`
                const ffRes = await fetch(ffUrl, { headers })
                if (ffRes.ok && ffRes.status !== 204) {
                    const data = await ffRes.json()
                    const tests = data.tests || []
                    if (tests.length > 0) {
                        console.log(`   🔎 ForceFrame: ${tests.length} tests encontrados.`)
                        for (const test of tests) {
                            const record = {
                                player_id: mapping.player_id,
                                test_date: test.testDateUtc?.split('T')[0],
                                test_time: test.testDateUtc?.split('T')[1]?.split('.')[0],
                                device: 'ForceFrame',
                                test_type: 'Strength',
                                movement: test.testTypeName,
                                left_value: test.outerLeftMaxForce || test.innerLeftMaxForce || 0,
                                right_value: test.outerRightMaxForce || test.innerRightMaxForce || 0,
                                imbalance_pct: Math.abs(((test.outerLeftMaxForce - (test.outerRightMaxForce || 1)) / Math.max(test.outerLeftMaxForce, test.outerRightMaxForce || 1)) * 100),
                                raw_metrics: test,
                                organization_id: mapping.organization_id,
                                updated_at: new Date().toISOString()
                            }
                            const { error } = await supabase.from('vald_tests').upsert(record, { onConflict: 'player_id,test_date,test_time,movement' })
                            if (!error) totalSaved++
                        }
                    }
                }

                // --- 2. FORCEDECKS ---
                const fdUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&profileId=${mapping.external_id}&modifiedFromUtc=${syncFrom}`
                const fdRes = await fetch(fdUrl, { headers })
                if (fdRes.ok && fdRes.status !== 204) {
                    const fdData = await fdRes.json()
                    const tests = fdData.tests || []
                    if (tests.length > 0) {
                        console.log(`   🔎 ForceDecks: ${tests.length} tests encontrados.`)
                        for (const test of tests) {
                            const trialsUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/v2019q3/teams/${tenant_id}/tests/${test.testId}/trials`
                            const trialsRes = await fetch(trialsUrl, { headers })
                            if (trialsRes.ok && trialsRes.status !== 204) {
                                const trials = await trialsRes.json() as any[]
                                if (trials.length > 0) {
                                    const trial = trials[0] // Main trial results
                                    const results = trial.results || []
                                    const jumpHeight = results.find((r: any) => r.definition?.name?.includes('Jump Height') && r.limb === 'Trial')?.value || 0
                                    const peakPower = results.find((r: any) => r.definition?.name?.includes('Peak Power') && r.limb === 'Trial')?.value || 0

                                    // Try to find asymmetry if it's a dual limb test
                                    const leftF = results.find((r: any) => r.definition?.name?.includes('Peak Force') && r.limb === 'Left')?.value || 0
                                    const rightF = results.find((r: any) => r.definition?.name?.includes('Peak Force') && r.limb === 'Right')?.value || 0
                                    let asym = 0
                                    if (leftF > 0 && rightF > 0) {
                                        asym = ((Math.max(leftF, rightF) / Math.min(leftF, rightF)) - 1) * 100
                                        if (rightF > leftF) asym = -asym // Right dominant
                                    }

                                    const record = {
                                        player_id: mapping.player_id,
                                        test_date: test.recordedDateUtc.split('T')[0],
                                        test_time: test.recordedDateUtc.split('T')[1].split('.')[0],
                                        device: 'ForceDecks',
                                        test_type: 'Jump',
                                        movement: test.testType,
                                        left_value: jumpHeight,
                                        right_value: peakPower, // We use right_value for peak power in jump tests temporarily or just rely on raw_metrics
                                        imbalance_pct: asym,
                                        raw_metrics: { ...test, results },
                                        organization_id: mapping.organization_id,
                                        updated_at: new Date().toISOString()
                                    }
                                    const { error } = await supabase.from('vald_tests').upsert(record, { onConflict: 'player_id,test_date,test_time,movement' })
                                    if (!error) totalSaved++
                                }
                            }
                        }
                    }
                }

                // --- 3. DYNAMO ---
                const dynamoUrl = `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests?profileId=${mapping.external_id}&modifiedFromUtc=${syncFrom}`
                const dyRes = await fetch(dynamoUrl, { headers })
                if (dyRes.ok && dyRes.status !== 204) {
                    const dyData = await dyRes.json()
                    const tests = dyData.items || []

                    if (tests.length > 0) {
                        console.log(`   🔎 DynaMo: ${tests.length} tests encontrados.`)
                        for (const test of tests) {
                            try {
                                // Fetch detail to get actual values
                                const detailRes = await fetch(`https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests/${test.id}`, { headers })
                                if (!detailRes.ok) continue
                                const detail = await detailRes.json()

                                const summaries = detail.summaries || []
                                const leftSummary = summaries.find((s: any) => s.laterality === 'LeftSide')
                                const rightSummary = summaries.find((s: any) => s.laterality === 'RightSide')
                                const neutralSummary = summaries.find((s: any) => s.laterality === 'Neutral')

                                const leftVal = leftSummary ? (leftSummary.maxForceNewtons || leftSummary.maxRangeOfMotionDegrees || 0) : 0
                                const rightVal = rightSummary ? (rightSummary.maxForceNewtons || rightSummary.maxRangeOfMotionDegrees || 0) : 0
                                const neutVal = neutralSummary ? (neutralSummary.maxForceNewtons || neutralSummary.maxRangeOfMotionDegrees || 0) : 0

                                const asymObj = detail.asymmetries?.find((a: any) => a.movement === test.movement)
                                const imbalance = asymObj ? asymObj.valuePercentage : 0

                                const record = {
                                    player_id: mapping.player_id,
                                    test_date: test.startTimeUTC?.split('T')[0],
                                    test_time: test.startTimeUTC?.split('T')[1]?.split('.')[0],
                                    device: 'DynaMo',
                                    test_type: test.testCategory,
                                    movement: test.movement,
                                    position: test.position,
                                    left_value: leftVal,
                                    right_value: rightVal,
                                    neutral_value: neutVal,
                                    imbalance_pct: imbalance,
                                    raw_metrics: detail,
                                    organization_id: mapping.organization_id,
                                    updated_at: new Date().toISOString()
                                }
                                const { error } = await supabase.from('vald_tests').upsert(record, { onConflict: 'player_id,test_date,test_time,movement' })
                                if (!error) totalSaved++
                            } catch (detailErr: any) {
                                console.error(`      ⚠️ Error fetching DynaMo test detail (${test.id}):`, detailErr.message)
                            }
                        }
                    }
                }

            } catch (err: any) {
                console.error(`   ❌ Error en ${mapping.external_name}:`, err.message)
            }
        }

        console.log(`\n✨ Sincronización COMPLETA Finalizada. Total registros procesados: ${totalSaved}`)

    } catch (e: any) {
        console.error('🔴 Error Crítico:', e.message)
    }
}

syncValdFull()
