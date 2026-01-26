
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function getValdAthletes() {
    const { data: config, error } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'vald')
        .single()

    if (error || !config) {
        console.error('VALD config not found', error)
        return
    }

    const { client_id, client_secret, tenant_id } = config.credentials

    console.log('Authenticating with VALD...')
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
    if (!authData.access_token) {
        console.error('Failed to get VALD access token', authData)
        return
    }

    const token = authData.access_token
    const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' }

    // Based on search results
    const profileUrls = [
        `https://prd-euw-api-externalprofile.valdperformance.com/profiles/v1?tenantId=${tenant_id}`,
        `https://prd-euw-api-externalprofile.valdperformance.com/v1/profiles?tenantId=${tenant_id}`,
        `https://prd-euw-api-externalprofile.valdperformance.com/profiles?tenantId=${tenant_id}`
    ]

    for (const url of profileUrls) {
        console.log(`Checking profile URL: ${url}`)
        try {
            const res = await fetch(url, { headers })
            if (res.ok) {
                const data = await res.json()
                console.log(`\n✅ SUCCESS! Athletes found at ${url}:`)
                const athletes = data.profiles || data || []
                athletes.forEach((a: any) => {
                    console.log(`- ${a.givenName} ${a.familyName} (ID: ${a.id})`)
                })
                return
            } else {
                console.log(`Status: ${res.status}`)
                const text = await res.text()
                console.log(`Response: ${text.substring(0, 100)}`)
            }
        } catch (e) {
            console.error(`Error at ${url}:`, e)
        }
    }
}

getValdAthletes()
