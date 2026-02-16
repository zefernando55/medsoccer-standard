
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function testDynamo() {
    const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
    const { client_id, client_secret, tenant_id } = config.credentials

    const authResponse = await fetch(`https://security.valdperformance.com/connect/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
    })
    const authData = await authResponse.json()
    const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

    const externalId = 'ee7becd1-5b13-4db6-8519-0311652e6c56'
    const dynamoUrl = `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests?profileId=${externalId}`
    const dyRes = await fetch(dynamoUrl, { headers })
    const data = await dyRes.json()

    if (data.items && data.items.length > 0) {
        const testId = data.items[0].id
        const tRes = await fetch(`https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests/${testId}`, { headers })
        const detail = await tRes.json()
        console.log('Single Test Detail:', JSON.stringify(detail, null, 2))
    }
}

testDynamo()
