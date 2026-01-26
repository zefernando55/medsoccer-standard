
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function getExternalAthletes() {
    try {
        // 1. Catapult
        const { data: catConfig } = await supabase.from('integrations_config').select('*').eq('platform', 'catapult').single()
        const catAthletes = []
        if (catConfig) {
            const res = await fetch(`https://connect-eu.catapultsports.com/api/v6/athletes`, {
                headers: { 'Authorization': `Bearer ${catConfig.credentials.api_token}` }
            })
            if (res.ok) {
                const data = await res.json()
                data.forEach((a: any) => {
                    catAthletes.push({ id: a.id, name: `${a.first_name} ${a.last_name}`, platform: 'catapult' })
                })
            }
        }

        // 2. VALD (from tests since we can't find direct athletes endpoint easily)
        const { data: valdConfig } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
        const valdAthletes = []
        if (valdConfig) {
            const { client_id, client_secret, tenant_id } = valdConfig.credentials
            const authResponse = await fetch(`https://security.valdperformance.com/connect/token`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
            })
            const authData = await authResponse.json()
            const heads = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

            // Try fetching tests to extract names if possible, or try a known profile endpoint logic
            const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&limit=100`
            const ffRes = await fetch(ffUrl, { headers: heads })
            if (ffRes.ok) {
                const data = await ffRes.json()
                const tests = data.tests || []
                const seenNodes = new Set()
                tests.forEach((t: any) => {
                    if (!seenNodes.has(t.profileId)) {
                        seenNodes.add(t.profileId)
                        // Note: ForceFrame tests don't usually have names, just profileId.
                        // I'll try to get names from DynaMo profiles which sometimes works.
                        valdAthletes.push({ id: t.profileId, name: `VALD Player (${t.testTypeName})`, platform: 'vald' })
                    }
                })
            }
        }

        // 3. Medsoccer Players
        const { data: players } = await supabase.from('players').select('id, name').is('deleted_at', null)

        console.log('\n--- JUGADORES EN MEDSOCCER PRO ---')
        players?.forEach(p => console.log(`- ${p.name} (ID: ${p.id})`))

        console.log('\n--- ATLETAS EN CATAPULT ---')
        catAthletes.forEach(a => console.log(`- ${a.name} (ID: ${a.id})`))

        console.log('\n--- ATLETAS EN VALD (IDs detectados en tests) ---')
        valdAthletes.forEach(a => console.log(`- ${a.id} (${a.name})`))

    } catch (e) {
        console.error(e)
    }
}

getExternalAthletes()
