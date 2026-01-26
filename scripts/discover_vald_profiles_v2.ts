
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

        const baseUrls = [
            'https://prd-euw-api-extprofiles.valdperformance.com',
            'https://prd-euw-api-externalforceframe.valdperformance.com',
            'https://prd-euw-api-extforcedecks.valdperformance.com',
            'https://prd-euw-api-extdynamo.valdperformance.com'
        ]

        const paths = [
            '/profiles',
            '/v1/profiles',
            '/v2/profiles',
            '/athletes',
            '/v1/athletes'
        ]

        console.log('Searching for profiles endpoint...')
        for (const baseUrl of baseUrls) {
            for (const path of paths) {
                const url = `${baseUrl}${path}?tenantId=${tenant_id}`
                try {
                    const res = await fetch(url, { headers })
                    if (res.ok) {
                        const data = await res.json()
                        const profiles = data.profiles || data.data || data || []
                        console.log(`✅ FOUND: ${url} -> ${profiles.length} profiles`)
                        return
                    }
                } catch (e) { }
            }
        }
        console.log('No endpoint found with 200 OK.')

    } catch (error) {
        console.error('Error:', error)
    }
}

discoverValdProfiles()
