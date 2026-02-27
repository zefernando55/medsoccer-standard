
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function syncLucasForceFrame() {
    try {
        const playerName = 'Lucas Noubi'
        const orgId = 'd901de0a-c07a-4c22-990a-f000b0101010' // Deportivo
        const valdId = '00bf4e30-f465-464c-bbe4-b8335baef84f'

        console.log(`--- SINCRO FORCEFRAME: ${playerName} ---`)

        // 1. Get or Create player
        let { data: player } = await supabase.from('players').select('*').ilike('name', playerName).single()

        if (!player) {
            console.log('Player not found, creating...')
            const { data: newPlayer, error: createError } = await supabase.from('players').insert({
                name: playerName,
                organization_id: orgId,
                number: 0, // Placeholder
                position: 'DF' // Defender
            }).select().single()

            if (createError) {
                console.error('Error creating player:', createError.message)
                return
            }
            player = newPlayer
            console.log(`Created player: ${player.name} (${player.id})`)
        } else {
            console.log(`Found player: ${player.name} (${player.id})`)
        }

        // 2. Ensure mapping exists (first clear potential conflict)
        await supabase.from('player_external_mapping').delete().eq('external_id', valdId).eq('platform_name', 'vald')

        const { error: mappingError } = await supabase.from('player_external_mapping').upsert({
            player_id: player.id,
            platform_name: 'vald',
            external_id: valdId,
            external_name: playerName,
            organization_id: orgId
        }, { onConflict: 'player_id,platform_name' })

        if (mappingError) {
            console.error('Error in mapping:', mappingError.message)
            return
        }
        console.log('Mapping VALD OK.')

        // 3. Sync ForceFrame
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

        console.log('Fetching ForceFrame data...')
        const ffRes = await fetch(ffUrl, { headers })
        if (ffRes.ok && ffRes.status !== 204) {
            const data = await ffRes.json()
            const tests = data.tests || []
            console.log(`Found ${tests.length} tests.`)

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
                    organization_id: orgId,
                    updated_at: new Date().toISOString()
                }

                const { error } = await supabase.from('vald_tests').upsert(record, {
                    onConflict: 'player_id,test_date,test_time,movement'
                })
                if (!error) saved++
            }
            console.log(`Successfully synced ${saved} tests for ${playerName}.`)
        } else {
            console.log('No tests found or error fetching.')
        }

    } catch (e: any) {
        console.error('Critical Error:', e.message)
    }
}

syncLucasForceFrame()
