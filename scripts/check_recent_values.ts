
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function checkRecentSessions() {
    const { data, error } = await supabase
        .from('external_load')
        .select('*')
        .gte('date', '2025-12-01')
        .order('date', { ascending: false })
        .limit(10)

    if (error) {
        console.error(error)
        return
    }

    data.forEach(r => {
        console.log(`Date: ${r.date} | Player: ${r.player_id} | Dist: ${r.total_distance.toFixed(0)} | HSR: ${r.hsr_total} | Acc: ${r.accelerations} | Dec: ${r.decelerations} | Imb: ${r.running_imbalance?.toFixed(2)}`)
    })
}

checkRecentSessions()
