
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function exploreValdAthletes() {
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

    // Fetch athletes (DynaMo API)
    const dynamoAthletesUrl = `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/athletes`
    const athletesRes = await fetch(dynamoAthletesUrl, { headers })
    console.log('DynaMo Athletes Status:', athletesRes.status)
    const athletes = await athletesRes.json()
    console.log('Athletes Count:', athletes.length)
    if (athletes.length > 0) {
        console.log('Athlete Example:', JSON.stringify(athletes[0], null, 2))
    }
}

exploreValdAthletes()
