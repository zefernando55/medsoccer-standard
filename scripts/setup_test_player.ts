
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function task() {
    const lucasName = 'Lucas Noubi'
    const testPlayerName = 'Test Player'

    console.log('--- PREPARING TEST PLAYER WITH LUCAS DATA ---')

    // 1. Get Lucas Player (to delete)
    const { data: lucas } = await supabase.from('players').select('id').ilike('name', lucasName).single()

    // 2. Get Test Player
    const { data: testPlayer } = await supabase.from('players').select('id, organization_id').eq('name', testPlayerName).single()

    if (!testPlayer) {
        console.error('Test Player not found!')
        return
    }
    console.log(`Test Player found: ${testPlayer.id} [Org: ${testPlayer.organization_id}]`)

    // 3. Delete Lucas player and his mappings
    if (lucas) {
        console.log(`Deleting Lucas Noubi (${lucas.id})...`)
        await supabase.from('player_external_mapping').delete().eq('player_id', lucas.id)
        await supabase.from('players').delete().eq('id', lucas.id)
    }

    // 4. Update Test Player Mappings to Lucas IDs
    const catapultId = 'aaa56032-0088-4c2d-b751-40c79d6e6cc9'
    const valdId = '00bf4e30-f465-464c-bbe4-b8335baef84f'

    console.log('Updating mappings for Test Player...')

    // Catapult Mapping
    await supabase.from('player_external_mapping').upsert({
        player_id: testPlayer.id,
        platform_name: 'catapult',
        external_id: catapultId,
        external_name: testPlayerName,
        organization_id: testPlayer.organization_id
    }, { onConflict: 'player_id,platform_name' })

    // VALD Mapping
    await supabase.from('player_external_mapping').upsert({
        player_id: testPlayer.id,
        platform_name: 'vald',
        external_id: valdId,
        external_name: testPlayerName,
        organization_id: testPlayer.organization_id
    }, { onConflict: 'player_id,platform_name' })

    console.log('Mappings updated successfully.')

    // 5. Trigger VALD Sync (ForceFrame)
    console.log('Syncing ForceFrame data for Test Player...')
    // I will reuse the logic from previous script but for Test Player
    const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
    const { client_id, client_secret, tenant_id } = config.credentials

    const authRes = await fetch(`https://security.valdperformance.com/connect/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
    })
    const authData = await authRes.json()
    const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

    const syncFrom = '2024-01-01T00:00:00Z'
    const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${valdId}&modifiedFromUtc=${syncFrom}`

    const ffRes = await fetch(ffUrl, { headers })
    if (ffRes.ok && ffRes.status !== 204) {
        const data = await ffRes.json()
        const tests = data.tests || []
        let saved = 0
        for (const test of tests) {
            const record = {
                player_id: testPlayer.id,
                test_date: test.testDateUtc?.split('T')[0],
                test_time: test.testDateUtc.split('T')[1].split('.')[0],
                device: 'ForceFrame',
                test_type: 'Strength',
                movement: test.testTypeName,
                left_value: test.outerLeftMaxForce || test.innerLeftMaxForce || 0,
                right_value: test.outerRightMaxForce || test.innerRightMaxForce || 0,
                imbalance_pct: Math.abs(((test.outerLeftMaxForce - (test.outerRightMaxForce || 1)) / Math.max(test.outerLeftMaxForce, test.outerRightMaxForce || 1)) * 100),
                raw_metrics: test,
                organization_id: testPlayer.organization_id,
                updated_at: new Date().toISOString()
            }
            await supabase.from('vald_tests').upsert(record, { onConflict: 'player_id,test_date,test_time,movement' })
            saved++
        }
        console.log(`ForceFrame: Synced ${saved} tests.`)
    }

    console.log('--- DONE! Test Player is ready with Lucas history ---')
}

task()
