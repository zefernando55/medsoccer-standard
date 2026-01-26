
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function autoMapCatapult() {
    try {
        console.log('--- AUTO-MAPEANDO CATAPULT POR NOMBRE ---')

        const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'catapult').single()
        if (!config) return

        const token = config.credentials.api_token
        const res = await fetch(`https://connect-eu.catapultsports.com/api/v6/athletes`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })

        if (!res.ok) {
            console.error('Error fetching athletes:', res.status)
            return
        }

        const athletes = await res.json()
        console.log(`Encontrados ${athletes.length} atletas en Catapult.`)

        const { data: players } = await supabase.from('players').select('id, name').is('deleted_at', null)

        const mappings = []
        for (const athlete of athletes) {
            const athleteName = `${athlete.first_name} ${athlete.last_name}`.trim().toLowerCase()
            const match = players?.find(p => {
                const pName = p.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                const aName = athleteName.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                return pName.includes(aName) || aName.includes(pName)
            })

            if (match) {
                console.log(`✅ MATCH: ${athleteName} -> ${match.name} (ID: ${athlete.id})`)
                mappings.push({
                    player_id: match.id,
                    platform_name: 'catapult',
                    external_id: athlete.id,
                    external_name: `${athlete.first_name} ${athlete.last_name}`
                })
            }
        }

        if (mappings.length > 0) {
            const { error } = await supabase.from('player_external_mapping').upsert(mappings, {
                onConflict: 'player_id, platform_name'
            })
            if (error) console.error('Error saving mappings:', error)
            else console.log(`¡Éxito! Se han actualizado ${mappings.length} mapeos de Catapult.`)
        }

    } catch (e: any) {
        console.error('Error:', e.message)
    }
}

autoMapCatapult()
