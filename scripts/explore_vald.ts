
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function exploreVald() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'vald')
        .single()

    if (!config) return

    const { client_id, client_secret, tenant_id } = config.credentials

    const authUrl = `https://security.valdperformance.com/connect/token`
    const authResponse = await fetch(authUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            grant_type: 'client_credentials',
            client_id: client_id,
            client_secret: client_secret
        })
    })

    const authData = await authResponse.json()
    const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

    const modifiedFromUtc = '2025-07-09T00:00:00Z'

    console.log('Fetching DynaMo tests...')
    const dynamoUrl = `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests`
    const dRes = await fetch(dynamoUrl, { headers })
    console.log('Dynamo Status:', dRes.status)
    const dynamo = await dRes.json()
    console.log('Dynamo Response:', JSON.stringify(dynamo, null, 2))

    console.log('Fetching ForceFrame tests...')
    const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}`
    const ffRes = await fetch(ffUrl, { headers })
    console.log('ForceFrame Status:', ffRes.status)
    const forceframe = await ffRes.json()
    console.log('ForceFrame Response:', JSON.stringify(forceframe, null, 2))
}

exploreVald()
