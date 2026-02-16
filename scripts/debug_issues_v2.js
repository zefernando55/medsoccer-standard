require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    console.log('--- STAFF DATA (with active check) ---');
    const { data: staff, error: staffError } = await supabase.from('staff').select('id, first_name, last_name, role, active');
    if (staffError) console.error('Staff Error:', staffError);
    else console.log('Staff Records:', staff);

    console.log('\n--- TREATMENTS SCHEMA ---');
    const { data: dummy, error: dummyError } = await supabase.from('treatments').select('*').limit(0);
    if (dummyError) {
        console.log('Treatments error:', dummyError.message);
    } else {
        // Direct object keys might not work if empty, but we can try picking columns from a select
        // Better yet, just check if injury_id is in the error if we try to select it
        const { error: injuryIdError } = await supabase.from('treatments').select('injury_id').limit(0);
        if (injuryIdError) console.log('injury_id column check FAILED:', injuryIdError.message);
        else console.log('injury_id column exists!');
    }
}

check();
