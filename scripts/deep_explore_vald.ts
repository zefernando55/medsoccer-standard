
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function deepExploreVald() {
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

        // Test EVERY system for '/athletes' and '/profiles' and '/v1/athletes' etc.
        const systems = [
            'prd-euw-api-extforcedecks',
            'prd-euw-api-externalforceframe',
            'prd-euw-api-extdynamo',
            'prd-euw-api-extprofiles'
        ]

        const endpoints = [
            '/athletes',
            '/profiles',
            '/v1/athletes',
            '/v1/profiles',
            '/v2/athletes',
            '/v2/profiles',
            '/v2022q2/athletes'
        ]

        for (const system of systems) {
            for (const endpoint of endpoints) {
                const url = `https://${system}.valdperformance.com${endpoint}?tenantId=${tenant_id}`
                try {
                    const res = await fetch(url, { headers })
                    if (res.ok) {
                        const data = await res.json()
                        const items = data.profiles || data.athletes || data.data || (Array.isArray(data) ? data : [])
                        console.log(`✅ SUCCESS: ${url} -> Found ${items.length} items`)
                        if (items.length > 0) {
                            console.log('Sample:', JSON.stringify(items[0], null, 2))
                            // return // Stop at first success for this system? No, let's see all.
                        }
                    } else if (res.status !== 404) {
                        console.log(`⚠️ ${url} -> Status: ${res.status}`)
                    }
                } catch (e: any) {
                    // console.log(`❌ ${url} -> Error: ${e.message}`)
                }
            }
        }

    } catch (error) {
        console.error('Error:', error)
    }
}

deepExploreVald()
