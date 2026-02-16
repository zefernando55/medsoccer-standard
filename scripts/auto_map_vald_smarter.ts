
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function autoMapValdSmarter() {
    try {
        console.log('--- AUTO-MAPEANDO VALD (SMARTER) ---')

        const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
        const { client_id, client_secret, tenant_id } = config.credentials

        const authResponse = await fetch(`https://security.valdperformance.com/connect/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
        })
        const authData = await authResponse.json()
        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

        // Fetch ALL profiles
        const res = await fetch(`https://prd-euw-api-externalprofile.valdperformance.com/profiles?tenantId=${tenant_id}`, { headers })
        const rawData = await res.json()
        const profiles = Array.isArray(rawData) ? rawData : (rawData.profiles || rawData.data || [])
        console.log(`Encontrados ${profiles.length} perfiles en VALD.`)

        const { data: players } = await supabase.from('players').select('id, name').is('deleted_at', null)

        const mappingMapInternal = new Map()
        for (const profile of profiles) {
            const fullName = `${profile.givenName} ${profile.familyName}`.toLowerCase().trim()
            const match = players?.find(p => {
                const pName = p.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim()
                const vName = fullName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim()

                // Exigir coincidencia más exacta: 
                // 1. El nombre completo es igual
                // 2. O todas las palabras del nombre de Medsoccer están en el de VALD
                const pParts = pName.split(/\s+/)
                const vParts = vName.split(/\s+/)

                return pName === vName || (pParts.length >= 2 && pParts.every(part => vName.includes(part)))
            })

            if (match) {
                console.log(`✅ MATCH: ${fullName} -> ${match.name} (ID: ${profile.profileId})`)
                mappingMapInternal.set(match.id, {
                    player_id: match.id,
                    platform_name: 'vald',
                    external_id: profile.profileId,
                    external_name: fullName,
                    organization_id: config.organization_id
                })
            }
        }

        const finalMappings = Array.from(mappingMapInternal.values())
        if (finalMappings.length > 0) {
            const { error } = await supabase.from('player_external_mapping').upsert(finalMappings, {
                onConflict: 'player_id, platform_name'
            })
            if (error) console.error('Error saving mappings:', error)
            else console.log(`¡Éxito! Se han actualizado ${finalMappings.length} mapeos de VALD.`)
        }

    } catch (e: any) {
        console.error('Error:', e.message)
    }
}

autoMapValdSmarter()
