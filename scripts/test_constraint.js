require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkConstraints() {
    console.log('--- CHECKING CONSTRAINTS ---');
    const { data, error } = await supabase.rpc('get_table_constraints', { t_name: 'organization_members' });
    if (error) {
        // Fallback: try to query information_schema if RPC doesn't exist
        console.log('RPC get_table_constraints not found, trying direct query...');
        const { data: directData, error: directError } = await supabase.from('pg_constraint').select('*').limit(1);
        if (directError) console.error(directError);
        else console.log('Can query pg_constraint');
    } else {
        console.log(JSON.stringify(data, null, 2));
    }
}

// Since I can't easily query constraints via Supabase JS without an RPC, 
// I'll try to insert a test record with a potentially restricted role to see if it fails.
async function testInsert() {
    console.log('--- TEST INSERT WITH ROLE "podologo" ---');
    const { error } = await supabase.from('organization_members').insert({
        organization_id: 'f1111111-2222-3333-4444-555555555555',
        user_id: '00000000-0000-0000-0000-000000000001', // Should be some valid ID, but this is just a test
        role: 'podologo'
    });

    if (error) {
        console.log('Insert failed (as expected if constraint is old):', error.message);
    } else {
        console.log('Insert succeeded! Constraint is updated.');
        // Clean up
        await supabase.from('organization_members').delete().eq('user_id', '00000000-0000-0000-0000-000000000001').eq('organization_id', 'f1111111-2222-3333-4444-555555555555');
    }
}

testInsert();
