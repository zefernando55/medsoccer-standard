const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function checkRLS() {
    console.log('--- RLS POLICIES ---');
    const { data, error } = await supabase.rpc('get_policies'); // If it exists...

    // Alternative: query pg_policies
    const { data: pgPolicies, error: pgError } = await supabase.rpc('inspect_rls');

    if (pgError) {
        // Fallback: try to query via custom SQL if we have an RPC to run SQL (we don't usually)
        // Let's use the provided psql tool if available, but I'll try a node-postgres approach if I had the connection string.
        // I don't have the connection string, but I have 'npx supabase db psql'.
    }
}

async function dumpTableStats() {
    const tables = ['profiles', 'organizations', 'organization_members', 'players', 'injuries'];
    for (const table of tables) {
        const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
        console.log(`Table ${table}: ${count} rows`);
    }
}

dumpTableStats();
