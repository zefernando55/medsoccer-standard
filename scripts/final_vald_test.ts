
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function listValdAthletes() {
    try {
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'vald')
            .single()

        const { client_id, client_secret, tenant_id } = config.credentials
        const authUrl = `https://security.valdperformance.com/connect/token`
        const authResponse = await fetch(authUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
        })

        const authData = await authResponse.json()
        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

        // Try the base External API athletes endpoint for ForceFrame
        const url = `https://prd-euw-api-externalforceframe.valdperformance.com/athletes?tenantId=${tenant_id}`
        const res = await fetch(url, { headers })
        const text = await res.text()
        console.log('Status:', res.status)
        console.log('Response:', text.substring(0, 500))
    } catch (e) { console.error(e) }
}

listValdAthletes()
