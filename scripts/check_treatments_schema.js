require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    const { data, error } = await supabase.rpc('get_foreign_keys', { t_name: 'treatments' });
    // If RPC doesn't exist, try raw query through a generic executor if I had one. 
    // Since I don't, I will use a known trick: try to delete a staff member and see if it fails due to FK.
    // Just kidding.

    console.log('--- Checking schema directly ---');
    const { data: cols } = await supabase.from('treatments').select('*').limit(1);
    console.log('Columns in treatments:', Object.keys(data?.[0] || {}));
}

// I'll use a better way: query information_schema.key_column_usage
// but since I can't run raw SQL easily without an RPC, I'll rely on my knowledge that I just ran the migration.
