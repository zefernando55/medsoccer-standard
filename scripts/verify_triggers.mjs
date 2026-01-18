import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
const env = dotenv.config({ path: '.env.local' }).parsed;
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function checkTriggers() {
    console.log("Checking triggers on treatments and sessions...");

    // We can query information_schema if we have permissions, but often we don't via API.
    // Instead, let's look at the actual output of a recent sync.
    const { data: recentTreatments } = await supabase
        .from('calendar_events')
        .select('id, title, event_type, treatment_id, session_id, created_at')
        .not('treatment_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(5);

    console.log("Recent treatments in calendar_events:");
    console.table(recentTreatments);

    const { data: recentSessions } = await supabase
        .from('calendar_events')
        .select('id, title, event_type, treatment_id, session_id, created_at')
        .not('session_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(5);

    console.log("Recent sessions in calendar_events:");
    console.table(recentSessions);
}

checkTriggers();
