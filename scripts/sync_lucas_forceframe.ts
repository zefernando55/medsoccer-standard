
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncLucasForceFrame() {
    try {
        console.log('--- SYNC LUCAS NOUBI FORCEFRAME ---')

        // 1. Get player
        const { data: player, error: pErr } = await supabase
            .from('players')
            .select('id, name, organization_id')
            .ilike('name', '%Lucas%Noubi%')
            .single()

        if (pErr || !player) {
            console.error('Player Lucas Noubi not found in DB', pErr?.message)
            return
        }
        console.log(`Found player: ${player.name} (${player.id})`)

        const valdId = '00bf4e30-f465-464c-bbe4-b8335baef84f'

        // 2. Ensure mapping exists
        const { error: mErr } = await supabase.from('player_external_mapping').upsert({
            player_id: player.id,
            platform_name: 'vald',
            external_id: valdId,
            external_name: player.name,
            organization_id: player.organization_id
        }, { onConflict: 'player_id,platform_name' })

        if (mErr) {
            console.error('Error creating mapping:', mErr.message)
            return
        }
        console.log('VALD Mapping confirmed.')

        // 3. Get VALD config
        const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
        const { client_id, client_secret, tenant_id } = config.credentials

        // 4. Auth
        const authResponse = await fetch(`https://security.valdperformance.com/connect/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
        })
        const authData = await authResponse.json()
        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

        const syncFrom = '2024-01-01T00:00:00Z'

        // 5. ForceFrame only
        console.log(`🚀 Sincronizando ForceFrame para ${player.name}...`)
        const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${valdId}&modifiedFromUtc=${syncFrom}`
        const ffRes = await fetch(ffUrl, { headers })

        if (ffRes.ok && ffRes.status !== 204) {
            const data = await ffRes.json()
            const tests = data.tests || []
            console.log(`   🔎 Encontrados ${tests.length} tests de ForceFrame.`)

            let saved = 0
            for (const test of tests) {
                const record = {
                    player_id: player.id,
                    test_date: test.testDateUtc?.split('T')[0],
                    test_time: test.testDateUtc.split('T')[1].split('.')[0],
                    device: 'ForceFrame',
                    test_type: 'Strength',
                    movement: test.testTypeName,
                    left_value: test.outerLeftMaxForce || test.innerLeftMaxForce || 0,
                    right_value: test.outerRightMaxForce || test.innerRightMaxForce || 0,
                    imbalance_pct: Math.abs(((test.outerLeftMaxForce - (test.outerRightMaxForce || 1)) / Math.max(test.outerLeftMaxForce, test.outerRightMaxForce || 1)) * 100),
                    raw_metrics: test,
                    organization_id: player.organization_id,
                    updated_at: new Date().toISOString()
                }

                const { error } = await supabase.from('vald_tests').upsert(record, {
                    onConflict: 'player_id,test_date,test_time,movement'
                })
                if (!error) saved++
                else console.error(`   ❌ Error en ${test.testDateUtc}:`, error.message)
            }
            console.log(`✅ Sincronizados ${saved} registros de ForceFrame.`)
        } else {
            console.log(`No se encontraron datos o error ${ffRes.status}`)
        }

    } catch (e: any) {
        console.error('Error:', e.message)
    }
}

syncLucasForceFrame()
