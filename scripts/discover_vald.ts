
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function discoverVald() {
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

        // Try to get Groups first, maybe we can list people by group
        const groupsUrl = `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/groups`
        const groupsRes = await fetch(groupsUrl, { headers })
        if (groupsRes.ok) {
            const groups = await groupsRes.json()
            console.log('Groups:', groups)
            for (const g of groups) {
                // Try to get athletes for each group
                const agUrl = `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/athletegroups/${g.id}/athletes`
                const agRes = await fetch(agUrl, { headers })
                if (agRes.ok) {
                    const athletes = await agRes.json()
                    console.log(`Group ${g.name}:`, athletes.length)
                    athletes.slice(0, 3).forEach((a: any) => console.log(`- ${a.givenName} ${a.familyName} (${a.id})`))
                }
            }
        }

        // Try Dynamo Profiles endpoint (no v2022q2)
        const profilesUrl = `https://prd-euw-api-extdynamo.valdperformance.com/profiles?tenantId=${tenant_id}`
        const profRes = await fetch(profilesUrl, { headers })
        console.log('Profiles Status:', profRes.status)
        if (profRes.ok) {
            const profiles = await profRes.json()
            console.log('Profiles Found:', profiles.length)
        }

    } catch (e) {
        console.error(e)
    }
}

discoverVald()
