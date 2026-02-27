
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function checkMapping() {
    const valdId = '00bf4e30-f465-464c-bbe4-b8335baef84f'
    const { data: mappings } = await supabase
        .from('player_external_mapping')
        .select('player_id, external_name, players(name)')
        .eq('external_id', valdId)

    console.log('Mappings for this ID:', JSON.stringify(mappings, null, 2))
}

checkMapping()
