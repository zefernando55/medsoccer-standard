import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import fs from 'fs'

const env = dotenv.parse(fs.readFileSync('.env.local'))
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

async function checkTriggers() {
    console.log("Listing triggers on treatments and sessions...")
    const { data, error } = await supabase.rpc('get_triggers_direct', { table_names: ['treatments', 'sessions'] })

    if (error) {
        // Fallback to manual check of linked data if RPC fails
        console.log("RPC failed, checking recent event mappings...")
        const { data: events } = await supabase
            .from('calendar_events')
            .select('event_type, treatment_id, session_id, title')
            .not('treatment_id', 'is', null)
            .order('created_at', { ascending: false })
            .limit(10)
        console.table(events)
    } else {
        console.table(data)
    }
}

checkTriggers()
