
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

    const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}`
    const ffRes = await fetch(ffUrl, { headers })
    const data = await ffRes.json()

    console.log('Type of data:', typeof data)
    console.log('Is Array:', Array.isArray(data))
    if (!Array.isArray(data)) {
        console.log('Keys:', Object.keys(data))
    }
}

exploreVald()
