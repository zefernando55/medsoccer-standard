
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function autoMapVald() {
    try {
        console.log('--- AUTO-MAPEANDO VALD POR NOMBRE ---')

        // 1. Get VALD Config
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'vald')
            .single()

        const { client_id, client_secret, tenant_id } = config.credentials

        // 2. Auth VALD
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

        // 3. Get HUB Athletes (The one that worked!)
        const athletesUrl = `https://prd-euw-api-externalprofile.valdperformance.com/profiles?tenantId=${tenant_id}`
        const res = await fetch(athletesUrl, { headers })

        if (res.ok) {
            const data = await res.json()
            const athletes = data.profiles || data.data || data || []
            console.log(`Encontrados ${athletes.length} atletas en VALD Hub.`)

            // 4. Get Medsoccer Players
            const { data: players } = await supabase.from('players').select('id, name').is('deleted_at', null)

            const mappingsResult = []
            console.log('\n--- PROCESO DE MAPEADO ---')

            for (const athlete of athletes) {
                const athleteName = `${athlete.givenName || ''} ${athlete.familyName || ''}`.trim() || athlete.name
                if (!athleteName) continue

                // Búsqueda flexible de nombre
                const match = players?.find(p => {
                    const pName = p.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                    const aName = athleteName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")

                    // Coincidencia exacta o contenida
                    return pName.includes(aName) || aName.includes(pName) ||
                        (athlete.familyName && pName.includes(athlete.familyName.toLowerCase()))
                })

                if (match) {
                    const extId = athlete.id || athlete.profileId || athlete.athleteId
                    const alreadyFound = mappingsResult.find(m => m.player_id === match.id)
                    if (!alreadyFound) {
                        console.log(`✅ MATCH: ${athleteName} -> ${match.name} (ID: ${extId})`)
                        mappingsResult.push({
                            player_id: match.id,
                            platform_name: 'vald',
                            external_id: extId,
                            external_name: athleteName
                        })
                    } else {
                        console.log(`⚠️ SKIP: ${athleteName} (Ya mapeado ${match.name})`)
                    }
                }
            }

            if (mappingsResult.length > 0) {
                console.log(`\n💾 Guardando ${mappingsResult.length} mapeos en Supabase...`)
                const { error } = await supabase.from('player_external_mapping').upsert(mappingsResult, {
                    onConflict: 'player_id, platform_name'
                })
                if (error) console.error('Error al guardar mapeos:', error)
                else console.log(`¡Éxito! Se han actualizado los mapeos correctamente.`)
            }
        } else {
            console.error('No se pudo encontrar la lista de atletas en VALD Hub.')
        }
    } catch (e: any) {
        console.error('Error en autoMapVald:', e.message)
    }
}

autoMapVald()
