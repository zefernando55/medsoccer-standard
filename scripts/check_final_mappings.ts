
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function check() {
    const { data: mappings } = await supabase.from('player_external_mapping').select('player_id, platform_name, external_id, players(name)')
    console.log(JSON.stringify(mappings, null, 2))
}

check()
