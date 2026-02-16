
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function dumpMappings() {
    const { data: mappings, error } = await supabase
        .from('player_external_mapping')
        .select(`
            id,
            player_id,
            platform_name,
            external_id,
            external_name,
            players (
                name
            )
        `)

    if (error) {
        console.error('Error:', error)
        return
    }

    console.log('--- ALL MAPPINGS ---')
    mappings.forEach(m => {
        console.log(`Player: ${m.players?.name} | Platform: ${m.platform_name} | ExternalID: ${m.external_id}`)
    })
}

dumpMappings()
