
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function checkSpecificAthlete() {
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

        const athleteId = '82f128a4-142c-418f-842c-8b91234bac9b' // Alvaro Fernandez
        const oldStart = '2020-01-01T00:00:00Z'

        const trials = [
            `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${athleteId}&modifiedFromUtc=${oldStart}`,
            `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&athleteId=${athleteId}&modifiedFromUtc=${oldStart}`,
            `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&profileId=${athleteId}&modifiedFromUtc=${oldStart}`,
            `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&athleteId=${athleteId}&modifiedFromUtc=${oldStart}`
        ]

        console.log('Searching tests for Alvaro Fernandez...')
        for (const url of trials) {
            const res = await fetch(url, { headers })
            if (res.ok) {
                const data = await res.json()
                const tests = data.tests || data.data || (Array.isArray(data) ? data : [])
                console.log(`✅ SUCCESS: Found ${tests.length} tests. URL: ${url.split('valdperformance.com/')[1]}`)
            } else {
                console.log(`❌ FAILED: Status ${res.status}. URL: ${url.split('valdperformance.com/')[1]}`)
            }
        }

    } catch (error) {
        console.error('Error:', error)
    }
}

checkSpecificAthlete()
