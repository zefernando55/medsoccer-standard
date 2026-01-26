
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function discoverValdProfiles() {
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

        const endpoints = [
            `https://prd-euw-api-externalforceframe.valdperformance.com/profiles?tenantId=${tenant_id}`,
            `https://prd-euw-api-extforcedecks.valdperformance.com/profiles?tenantId=${tenant_id}`,
            `https://prd-euw-api-extdynamo.valdperformance.com/profiles?tenantId=${tenant_id}`,
            `https://prd-euw-api-extprofiles.valdperformance.com/profiles?tenantId=${tenant_id}`
        ]

        console.log('Searching for profiles endpoint...')
        for (const url of endpoints) {
            try {
                const res = await fetch(url, { headers })
                console.log(`${url.split('valdperformance.com/')[1]} -> Status: ${res.status}`)
                if (res.ok) {
                    const data = await res.json()
                    const profiles = data.profiles || data.data || data || []
                    console.log(`   ✅ Found ${profiles.length} profiles!`)
                    if (profiles.length > 0) {
                        console.log(`   Sample:`, JSON.stringify(profiles[0], null, 2))
                    }
                }
            } catch (e: any) {
                console.log(`${url} -> Error: ${e.message}`)
            }
        }

    } catch (error) {
        console.error('Error:', error)
    }
}

discoverValdProfiles()
