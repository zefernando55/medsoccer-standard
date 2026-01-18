import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import fs from 'fs'

const env = dotenv.parse(fs.readFileSync('.env.local'))
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

async function checkEvents() {
    const { data, error } = await supabase
        .from('calendar_events')
        .select('id, title, event_type, event_date, created_at')
        .order('created_at', { ascending: false })
        .limit(10)

    if (error) {
        console.error(error)
    } else {
        console.table(data)
    }
}

checkEvents()
