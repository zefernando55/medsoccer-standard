import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import fs from 'fs'

const env = dotenv.parse(fs.readFileSync('.env.local'))
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

async function checkConstraints() {
    const { data, error } = await supabase.from('calendar_events').select('*').limit(0)
    // I want to see the error if I try to insert a wrong staff_id
    console.log("Attempting test insert with bad staff_id...")
    const { error: err } = await supabase.from('calendar_events').insert({
        event_type: 'physiotherapy',
        title: 'Test',
        event_date: '2026-01-16',
        staff_id: '323a0f7f-6092-46e6-99f8-485781e27111', // This is a profile ID, not staff ID
        player_id: '323a0f7f-6092-46e6-99f8-485781e27111' // Test player ID (new one)
    })
    console.log("Error:", err)
}

checkConstraints()
