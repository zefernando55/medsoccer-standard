
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) { process.exit(1) }
const supabase = createClient(supabaseUrl, supabaseKey)

async function debugSchema() {
    console.log('--- rpe_logs Columns ---')
    // We can't select from information_schema with the JS client usually unless configured,
    // so we'll just try to select one row and see keys.
    const { data: log } = await supabase.from('rpe_logs').select('*').limit(1)
    if (log && log[0]) console.log(Object.keys(log[0]))

    console.log('\n--- calendar_events Sample Duration ---')
    const { data: evtSample } = await supabase.from('calendar_events').select('duration').not('duration', 'is', null).limit(1)
    if (evtSample && evtSample[0]) console.log('Duration:', evtSample[0].duration, 'Type:', typeof evtSample[0].duration)

    console.log('\n--- sessions Columns ---')
    const { data: sess } = await supabase.from('sessions').select('*').limit(1)
    if (sess && sess[0]) console.log(Object.keys(sess[0]))

    // Try to join rpe_logs with calendar_events
    console.log('\n--- Join Test: rpe_logs -> calendar_events ---')
    const { data: joinData, error: joinError } = await supabase
        .from('rpe_logs')
        .select('*, calendar_events(title, duration_minutes)')
        .limit(1)

    if (joinError) console.error('Join Error:', joinError.message)
    else console.log('Join Success:', joinData)
}

debugSchema()
