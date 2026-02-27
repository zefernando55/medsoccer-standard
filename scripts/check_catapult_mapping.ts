
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function check() {
    const { data: m } = await supabase.from('player_external_mapping').select('player_id, external_name').eq('external_id', 'aaa56032-0088-4c2d-b751-40c79d6e6cc9')
    console.log(m)
}

check()
