
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function check() {
    const testPlayerId = '1f579f97-cc36-4b90-befb-7e6f4a341013'
    const { data: records } = await supabase
        .from('external_load')
        .select('date')
        .eq('player_id', testPlayerId)
        .order('date', { ascending: false })
        .limit(5)

    console.log('Last 5 Catapult dates for Test Player:')
    console.log(records)

    const { data: vRecords } = await supabase
        .from('vald_tests')
        .select('test_date')
        .eq('player_id', testPlayerId)
        .order('test_date', { ascending: false })
        .limit(5)

    console.log('Last 5 VALD ForceFrame dates for Test Player:')
    console.log(vRecords)
}

check()
