require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    console.log('--- ALL STAFF RECORDS ---');
    const { data: staff, error } = await supabase.from('staff').select('*');
    if (error) console.error(error);
    else {
        console.log('Count:', staff.length);
        staff.forEach(s => {
            console.log(`[${s.id}] ${s.first_name} ${s.last_name} | Role: ${s.role} | Org: ${s.organization_id} | Active: ${s.active}`);
        });
    }
}

check();
