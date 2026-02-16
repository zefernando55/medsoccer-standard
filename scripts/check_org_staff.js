require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    console.log('--- STAFF BY ORGANIZATION ---');
    const { data: staff, error } = await supabase.from('staff').select('first_name, organization_id, role, active');
    if (error) console.error(error);
    else {
        staff.forEach(s => {
            console.log(`${s.first_name} | Org: ${s.organization_id} | Role: ${s.role} | Active: ${s.active}`);
        });
    }

    console.log('\n--- CHECKING TREATMENTS RELATIONSHIPS ---');
    // Check if we can select 'staff' from 'treatments' explicitly
    const { error: relError } = await supabase.from('treatments').select('*, staff(*)').limit(1);
    console.log('Treatments-Staff relationship error:', relError?.message);
}

check();
