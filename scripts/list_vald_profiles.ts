
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function listValdProfiles() {
    try {
        console.log('Fetching all profiles from VALD systems...')

        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'vald')
            .single()

        if (!config || !config.credentials) {
            console.error('VALD config not found')
            return
        }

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

        // Fetching profiles (Athletes)
        // Note: The profiles endpoint might vary by system, but there's a common 'profiles' endpoint for the HUB.
        // Let's try the common one.
        const profilesUrl = `https://prd-euw-api-extprofiles.valdperformance.com/profiles?tenantId=${tenant_id}`

        console.log('Fetching profiles from:', profilesUrl)
        const res = await fetch(profilesUrl, { headers })

        if (res.ok) {
            const data = await res.json()
            const profiles = data.profiles || data.data || data || []
            console.log(`Found ${profiles.length} profiles.`)
            console.log(JSON.stringify(profiles.map((p: any) => ({
                id: p.id || p.profileId,
                name: `${p.firstName} ${p.lastName}`,
                externalId: p.externalId
            })), null, 2))
        } else {
            console.error('Error fetching profiles:', await res.text())
        }
    } catch (error) {
        console.error('Core Error:', error)
    }
}

listValdProfiles()
