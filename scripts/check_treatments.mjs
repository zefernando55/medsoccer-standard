import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import fs from 'fs'

const env = dotenv.parse(fs.readFileSync('.env.local'))
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

async function checkTreatments() {
    console.log("Checking calendar events linked to treatments...")
    const { data: events, error: err } = await supabase
        .from('calendar_events')
        .select('id, title, event_type, treatment_id, session_id, event_date')
        .order('created_at', { ascending: false })
        .limit(20)

    if (err) {
        console.error(err)
    } else {
        console.table(events)
    }
}

checkTreatments()
