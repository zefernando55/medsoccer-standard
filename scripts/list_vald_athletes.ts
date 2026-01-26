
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
    const token = authData.access_token
    const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' }

    const base = `https://prd-euw-api-externalprofile.valdperformance.com`
    const trials = [
        `${base}/profiles/v1?tenantId=${tenant_id}`,
        `${base}/v1/profiles?tenantId=${tenant_id}`,
        `${base}/profiles?tenantId=${tenant_id}`,
        `https://prd-euw-api-external.valdperformance.com/profiles/v1?tenantId=${tenant_id}`
    ]

    for (const url of trials) {
        console.log(`Trying: ${url}`)
        const res = await fetch(url, { headers })
        if (res.ok) {
            console.log(`✅ MATCH!`)
            const data = await res.json()
            console.log('Keys in response:', Object.keys(data))
            let athletes = []
            if (Array.isArray(data)) athletes = data
            else if (data.profiles) athletes = data.profiles
            else if (data.athletes) athletes = data.athletes

            if (athletes.length > 0) {
                console.log('First athlete keys:', Object.keys(athletes[0]))
                console.log('First athlete:', JSON.stringify(athletes[0], null, 2))

                console.log('\n--- LIST ---')
                athletes.forEach((a: any) => {
                    const name = `${a.givenName || ''} ${a.familyName || ''}`.trim() || a.name || 'Sin Nombre'
                    const id = a.id || a.profileId || a.athleteId
                    console.log(`${name};${id}`)
                })
            }
            return
        } else {
            console.log(`Status: ${res.status}`)
        }
    }
}

getValdAthletes()
