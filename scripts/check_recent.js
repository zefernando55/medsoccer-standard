require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkRecent() {
    console.log('--- RECENT STAFF ---');
    const { data: staff, error } = await supabase.from('staff').select('first_name, last_name, organization_id, created_at').order('created_at', { ascending: false }).limit(5);
    if (error) console.error(error);
    else {
        staff.forEach(s => {
            console.log(`${s.first_name} ${s.last_name} | Org: ${s.organization_id} | Created: ${s.created_at}`);
        });
    }

    console.log('\n--- RECENT PROFILES ---');
    const { data: profiles, error: pError } = await supabase.from('profiles').select('full_name, role, current_organization_id, created_at').order('created_at', { ascending: false }).limit(5);
    if (pError) console.error(pError);
    else {
        profiles.forEach(p => {
            console.log(`${p.full_name} | Org: ${p.current_organization_id} | Role: ${p.role} | Created: ${p.created_at}`);
        });
    }
}

checkRecent();
