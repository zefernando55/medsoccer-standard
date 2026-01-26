
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function getValdFullList() {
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

    // Probamos los distintos endpoints conocidos que han funcionado antes
    const endpoints = [
        `https://prd-euw-api-externalprofile.valdperformance.com/v1/profiles?tenantId=${tenant_id}`,
        `https://prd-euw-api-externalprofile.valdperformance.com/profiles?tenantId=${tenant_id}`
    ]

    for (const url of endpoints) {
        console.log(`Intentando: ${url}`)
        try {
            const res = await fetch(url, { headers })
            if (res.ok) {
                const data = await res.json()
                const athletes = data.profiles || data || []

                console.log('\n--- LISTADO COMPLETO DE ATLETAS EN VALD HUB ---')
                console.log('Formato: Nombre Atleta | ID VALD\n')

                athletes.forEach((a: any) => {
                    const name = `${a.givenName || ''} ${a.familyName || ''}`.trim() || a.name || 'Sin Nombre'
                    const id = a.id || a.profileId || a.athleteId
                    console.log(`${name} | ${id}`)
                })
                return
            } else {
                console.log(`Error en ${url}: ${res.status}`)
            }
        } catch (e) {
            console.error(e)
        }
    }
}

getValdFullList()
