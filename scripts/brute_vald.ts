
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function bruteForceValdAthletes() {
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

        const endpoints = [
            `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/athletes`,
            `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/athletes?tenantId=${tenant_id}`,
            `https://prd-euw-api-extdynamo.valdperformance.com/v1/athletes?tenantId=${tenant_id}`,
            `https://prd-euw-api-externalforceframe.valdperformance.com/v2/athletes?tenantId=${tenant_id}`,
            `https://prd-euw-api-externalforceframe.valdperformance.com/v1/athletes?tenantId=${tenant_id}`,
            `https://prd-euw-api-extforcedecks.valdperformance.com/v1/athletes?teamId=${tenant_id}`
        ]

        for (const url of endpoints) {
            console.log(`Checking: ${url}`)
            const res = await fetch(url, { headers })
            if (res.ok) {
                const data = await res.json()
                console.log(`FOUND! ${data.length} athletes.`)
                console.log('Sample:', data[0])
                return
            } else {
                console.log(`Status: ${res.status}`)
            }
        }
        console.log('Could not find athletes endpoint.')
    } catch (e) {
        console.error(e)
    }
}

bruteForceValdAthletes()
