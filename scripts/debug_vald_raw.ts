
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function debugValdData() {
    try {
        const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
        const { client_id, client_secret, tenant_id } = config.credentials
        const authResponse = await fetch(`https://security.valdperformance.com/connect/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
        })
        const authData = await authResponse.json()
        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

        const modifiedFromUtc = '2025-07-09T00:00:00Z'
        const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}&limit=1`
        const res = await fetch(ffUrl, { headers })
        const data = await res.json()
        console.log('Test Sample:', JSON.stringify(data.tests?.[0], null, 2))
    } catch (e) {
        console.error(e)
    }
}

debugValdData()
