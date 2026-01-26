
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function listLocalPlayers() {
    console.log('Fetching local players from MedSoccer Pro...')

    const { data: players, error } = await supabase
        .from('players')
        .select('id, name, number')
        .is('deleted_at', null)
        .order('name', { ascending: true })

    if (error) {
        console.error('Error fetching players:', error)
        return
    }

    if (!players || players.length === 0) {
        console.log('No players found in database.')
        return
    }

    console.log('\n--- JUGADORES MEDSOCCER PRO (Nombre;ID) ---')
    players.forEach(p => {
        console.log(`${p.name}${p.number ? ` (#${p.number})` : ''};${p.id}`)
    })
}

listLocalPlayers()
