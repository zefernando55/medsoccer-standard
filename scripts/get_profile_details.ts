
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function getProfileDetails() {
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

        const profileIds = [
            'cc9f564a-2d19-4fb8-b07b-c50dabd693b6',
            'b8e6304e-b2f9-4ad8-ad7e-8a0cf559a601',
            'b9ce94fa-2435-4b5d-b63a-02d511e08d95'
        ]

        const systems = [
            'prd-euw-api-externalforceframe',
            'prd-euw-api-extforcedecks',
            'prd-euw-api-extdynamo'
        ]

        console.log('Testing individual profile endpoints...')
        for (const pid of profileIds) {
            for (const system of systems) {
                const url = `https://${system}.valdperformance.com/profiles/${pid}?tenantId=${tenant_id}`
                try {
                    const res = await fetch(url, { headers })
                    if (res.ok) {
                        const data = await res.json()
                        console.log(`✅ SUCCESS: ${url} -> ${JSON.stringify(data)}`)
                    }
                } catch (e) { }
            }
        }

    } catch (error) {
        console.error('Error:', error)
    }
}

getProfileDetails()
