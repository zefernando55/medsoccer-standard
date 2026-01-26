
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function inspectValdJson() {
    try {
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'vald')
            .single()

        const { client_id, client_secret, tenant_id } = config.credentials

        // 1. Authenticate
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
        const modifiedFromUtc = '2024-01-01T00:00:00Z'

        // Inspect ForceFrame
        console.log('--- ForceFrame Sample ---')
        const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}`
        const ffRes = await fetch(ffUrl, { headers })
        const ffData = await ffRes.json()
        const ffTests = ffData.tests || ffData.data || []
        if (ffTests.length > 0) {
            console.log(JSON.stringify(ffTests[0], null, 2))
        }

        // Inspect ForceDecks
        console.log('\n--- ForceDecks Sample ---')
        const fdUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}`
        const fdRes = await fetch(fdUrl, { headers })
        const fdData = await fdRes.json()
        const fdTests = fdData.tests || fdData.data || []
        if (fdTests.length > 0) {
            console.log(JSON.stringify(fdTests[0], null, 2))
        }

    } catch (error) {
        console.error('Error:', error)
    }
}

inspectValdJson()
