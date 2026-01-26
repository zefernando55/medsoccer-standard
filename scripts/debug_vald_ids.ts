
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function debugValdData() {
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

        // ForceFrame works, let's get names
        const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}`
        console.log('--- ForceFrame ---')
        const ffRes = await fetch(ffUrl, { headers })
        if (ffRes.ok) {
            const data = await ffRes.json()
            const tests = data.tests || data.data || []

            const athletes = new Map()
            tests.forEach((t: any) => {
                const id = t.profileId || t.athleteId || t.profile_id
                const name = t.athleteName || t.name || t.fullName
                if (!athletes.has(id)) {
                    athletes.set(id, name)
                }
            })

            console.log('Athletes Found (ProfileID -> Name):')
            for (const [id, name] of athletes) {
                console.log(`- ${id}: ${name}`)
            }
        }

        // Try to FIND correct URLs for DynaMo and ForceDecks
        // Often it's 'tests' or 'v1/tests'
        const trials = [
            `https://prd-euw-api-extdynamo.valdperformance.com/tests?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}`,
            `https://prd-euw-api-extdynamo.valdperformance.com/v1/tests?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}`,
            `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}`,
            `https://prd-euw-api-extforcedecks.valdperformance.com/v1/tests?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}`
        ]

        console.log('\n--- Trying to find valid endpoints for DynaMo/ForceDecks ---')
        for (const url of trials) {
            const res = await fetch(url, { headers })
            console.log(`${url.split('valdperformance.com/')[1]} -> Status: ${res.status}`)
        }

    } catch (error) {
        console.error('Error:', error)
    }
}

debugValdData()
