import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function checkDuplicateEvents() {
    // Get all calendar events with their treatment/session links
    const { data: events, error } = await supabase
        .from('calendar_events')
        .select('id, event_type, title, event_date, treatment_id, session_id, player_id')
        .order('event_date', { ascending: false })
        .limit(50)

    if (error) {
        console.error('Error:', error)
        return
    }

    console.log('\n=== Recent Calendar Events ===')
    console.log('Total events:', events?.length)

    // Group by treatment_id to find duplicates
    const treatmentGroups: Record<string, any[]> = {}
    events?.forEach(event => {
        if (event.treatment_id) {
            if (!treatmentGroups[event.treatment_id]) {
                treatmentGroups[event.treatment_id] = []
            }
            treatmentGroups[event.treatment_id].push(event)
        }
    })

    console.log('\n=== Treatments with multiple calendar events (DUPLICATES) ===')
    Object.entries(treatmentGroups).forEach(([treatmentId, eventList]) => {
        if (eventList.length > 1) {
            console.log(`\nTreatment ID: ${treatmentId}`)
            console.log('Events:', JSON.stringify(eventList, null, 2))
        }
    })

    // Show some sample events
    console.log('\n=== Sample Events ===')
    events?.slice(0, 10).forEach(event => {
        console.log({
            id: event.id,
            type: event.event_type,
            title: event.title,
            date: event.event_date,
            treatment_id: event.treatment_id,
            session_id: event.session_id
        })
    })
}

checkDuplicateEvents()
