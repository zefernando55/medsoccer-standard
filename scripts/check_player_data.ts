
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function checkData() {
    const playerId = '323a0f7f-6092-46e6-99f8-485781e27111' // Dani Barcia

    console.log(`--- Checking Dani Barcia (${playerId}) ---`)

    console.log('\n--- VALD TESTS ---')
    const { data: vald } = await supabase
        .from('vald_tests')
        .select('test_date, test_type, movement, device')
        .eq('player_id', playerId)
        .order('test_date', { ascending: false })

    console.log('Count:', vald?.length)
    console.log('Dates:', vald?.map(v => v.test_date).slice(0, 10))

    console.log('\n--- EXTERNAL LOAD ---')
    const { data: load } = await supabase
        .from('external_load')
        .select('date, session_type, total_distance')
        .eq('player_id', playerId)
        .order('date', { ascending: false })

    console.log('Count:', load?.length)
    console.log('Dates:', load?.map(l => l.date).slice(0, 10))

    console.log('\n--- RECENT SESSIONS ---')
    const { data: sessions } = await supabase
        .from('sessions')
        .select('session_date, session_type')
        .eq('player_id', playerId)
        .order('session_date', { ascending: false })
        .limit(5)
    console.log(sessions)
}

checkData()
