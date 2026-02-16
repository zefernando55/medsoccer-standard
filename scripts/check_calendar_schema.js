require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    console.log('--- CALENDAR_EVENTS COLUMNS ---');
    const { data, error } = await supabase.from('calendar_events').select('*').limit(0);
    if (error) console.error(error);
    else {
        // We can't use Object.keys(data[0]) if it's empty.
        // Let's try to get one record if exists
        const { data: records } = await supabase.from('calendar_events').select('*').limit(1);
        if (records && records.length > 0) {
            console.log('Columns:', Object.keys(records[0]));
        } else {
            console.log('No records found to infer columns. Trying RPC or information_schema next if needed.');
        }
    }

    console.log('\n--- POLICIES ON calendar_events ---');
    // We don't have a direct tool for policies, but we can try to insert a dummy row if we had a non-admin client.
    // However, I'll just check if the previous migration's policies are active by looking at pg_policies via RPC if I had one.
    // I will use a custom script to query pg_policies using service_role (which bypasses RLS but can see the table)
}

check();
