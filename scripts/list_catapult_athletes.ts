
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function listCatapultAthletes() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    if (!config) return console.error('No Catapult config')

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    console.log('Fetching Catapult athletes...')
    const res = await fetch(`${catapultUrl}/athletes`, {
        headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
    })

    if (res.ok) {
        const athletes = await res.json()
        console.log('\n--- ATLETAS CATAPULT (Nombre;ID) ---')
        athletes.forEach((a: any) => {
            const name = `${a.first_name} ${a.last_name}`.trim()
            console.log(`${name};${a.id}`)
        })
    } else {
        console.error(`Error ${res.status}:`, await res.text())
    }
}

listCatapultAthletes()
