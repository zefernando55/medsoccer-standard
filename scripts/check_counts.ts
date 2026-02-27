
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function check() {
    const testPlayerId = '1f579f97-cc36-4b90-befb-7e6f4a341013'
    const { count } = await supabase.from('external_load').select('*', { count: 'exact', head: true }).eq('player_id', testPlayerId)
    console.log(`Test Player has ${count} records in external_load.`)

    const { count: vCount } = await supabase.from('vald_tests').select('*', { count: 'exact', head: true }).eq('player_id', testPlayerId)
    console.log(`Test Player has ${vCount} records in vald_tests.`)
}

check()
