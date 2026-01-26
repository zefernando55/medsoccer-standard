
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function getValdAthletes() {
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

        // Fetch tests from all systems to find ALL unique profileIds
        const modifiedFromUtc = '2024-01-01T00:00:00Z'
        const systems = [
            { name: 'ForceFrame', url: `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}` },
            { name: 'ForceDecks', url: `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}` },
            { name: 'DynaMo', url: `https://prd-euw-api-extdynamo.valdperformance.com/tests?tenantId=${tenant_id}&modifiedFromUtc=${modifiedFromUtc}` }
        ]

        const allProfileIds = new Set<string>()

        console.log('--- FETCHING ALL TESTS TO FIND PROFILE IDs ---')
        for (const system of systems) {
            const res = await fetch(system.url, { headers })
            if (res.ok) {
                const data = await res.json()
                const tests = data.tests || data.data || (Array.isArray(data) ? data : [])
                console.log(`${system.name}: Found ${tests.length} tests.`)
                tests.forEach((t: any) => {
                    const pid = t.profileId || t.athleteId || t.profile_id
                    if (pid) allProfileIds.add(pid)
                })
            } else {
                console.log(`${system.name} failed: Status ${res.status}`)
            }
        }

        console.log('\nTotal Unique Profile IDs found:', allProfileIds.size)
        // console.log(Array.from(allProfileIds))

        // NOW: Try to get AGGREGATED data from DynaMo if it works
        // DynaMo often has a /v1/athletes endpoint that works in some regions
        const athletesUrls = [
            `https://prd-euw-api-extdynamo.valdperformance.com/v1/athletes?tenantId=${tenant_id}`,
            `https://prd-euw-api-externalforceframe.valdperformance.com/athletes?tenantId=${tenant_id}`,
            `https://prd-euw-api-extforcedecks.valdperformance.com/athletes?tenantId=${tenant_id}`
        ]

        console.log('\n--- FETCHING ATHLETE NAMES ---')
        const athletesMap = new Map<string, string>()

        for (const url of athletesUrls) {
            try {
                const res = await fetch(url, { headers })
                if (res.ok) {
                    const data = await res.json()
                    const athletes = data.athletes || data.data || (Array.isArray(data) ? data : [])
                    console.log(`Success from ${url.split('api-')[1].split('.')[0]}: Found ${athletes.length} athletes`)
                    athletes.forEach((a: any) => {
                        const id = a.id || a.profileId || a.athleteId
                        const name = a.fullName || `${a.firstName} ${a.lastName}` || a.name
                        if (id && name) athletesMap.set(id, name)
                    })
                }
            } catch (e) { }
        }

        console.log('\nFinal Athlete Mapping (ID -> Name):')
        for (const [id, name] of athletesMap) {
            console.log(`- ${id}: ${name}`)
        }

        // Check which IDs from tests are MISSING names
        const missingNames = Array.from(allProfileIds).filter(id => !athletesMap.has(id))
        console.log('\nIDs found in tests but missing names:', missingNames.length)
        if (missingNames.length > 0) {
            console.log('Sample missing IDs:', missingNames.slice(0, 5))
        }

    } catch (error) {
        console.error('Error:', error)
    }
}

getValdAthletes()
