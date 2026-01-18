const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
// Using Service Role if available would bypass RLS, but let's test with Anon first to see what the app sees (mostly). 
// Actually, for debugging, let's just see if data EXISTS first.
// If I don't have service role in .env.local, I'll rely on anon. 

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing env variables');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkIncidents() {
    console.log('--- Checking Incidents ---');

    // 1. Check ALL incidents
    const { data: all, error } = await supabase.from('incidents').select('*');

    if (error) {
        console.error('Error fetching incidents:', error);
    } else {
        console.log(`Total incidents found: ${all.length}`);
        console.table(all.map(i => ({ id: i.id, type: i.type, title: i.title, active: i.active, player_id: i.player_id })));
    }

    // 2. Check Active = true query
    const { data: active, error: activeError } = await supabase
        .from('incidents')
        .select('*')
        .eq('active', true);

    if (activeError) console.error('Error fetching active:', activeError);
    else console.log(`Active incidents found via query: ${active.length}`);
}

checkIncidents();
