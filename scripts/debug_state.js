const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function check() {
    const { data, error } = await supabase.rpc('am_i_superadmin');
    console.log('Result of am_i_superadmin():', data);
    if (error) console.error('Error calling RPC:', error);

    // Get the source of the function
    const { data: source, error: sourceError } = await supabase.rpc('get_function_source', { fn_name: 'am_i_superadmin' });
    // If get_function_source exists... if not, try this:
    // const { data: pgSource } = await supabase.from('pg_proc')... but we don't have direct access usually.
}

check();
