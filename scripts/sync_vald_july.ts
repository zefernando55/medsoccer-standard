
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncValdJuly() {
    try {
        console.log('🚀 Sincronizando pruebas de VALD para JULIO (2024 y 2025)...')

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

        // Períodos de Julio
        const periods = [
            { start: '2024-07-01T00:00:00Z', end: '2024-07-31T23:59:59Z' },
            { start: '2025-07-01T00:00:00Z', end: '2025-07-31T23:59:59Z' }
        ]

        let totalSaved = 0

        for (const mapping of mappings) {
            console.log(`\n👤 Jugador: ${mapping.external_name}`)
            for (const period of periods) {
                // ForceDecks
                const fdUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&profileId=${mapping.external_id}&modifiedFromUtc=${period.start}`
                const fdRes = await fetch(fdUrl, { headers })
                if (fdRes.ok) {
                    const fdData = await fdRes.json()
                    const tests = (fdData.tests || fdData || []).filter((t: any) => t.recordedDateUtc <= period.end)

                    for (const test of tests) {
                        const trialsUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/v2019q3/teams/${tenant_id}/tests/${test.testId}/trials`
                        const trialsRes = await fetch(trialsUrl, { headers })
                        if (trialsRes.ok) {
                            const trials = await trialsRes.json() as any[]
                            if (trials.length > 0) {
                                const trial = trials[0]
                                const jumpHeightMetric = trial.results?.find((r: any) => r.definition?.name?.includes('Jump Height') && r.limb === 'Trial')

                                let moveName = test.testType
                                if (moveName.includes('Countermovement Jump')) moveName = 'CMJ'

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
                                    updated_at: new Date().toISOString()
                                }
                                const { error } = await supabase.from('vald_tests').upsert(record)
                                if (error) console.error(`      ❌ Error al guardar ${moveName}:`, error.message)
                                else {
                                    totalSaved++
                                    console.log(`   ✅ [${record.test_date}] ${moveName}: ${jumpHeightMetric?.value} cm`)
                                }
                            }
                        }
                    }
                }
            }
        }

        console.log(`\n✨ Sincronización de Julio Finalizada. Registros: ${totalSaved}`)

    } catch (e: any) {
        console.error('Error:', e.message)
    }
}

syncValdJuly()
