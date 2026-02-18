require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkProfiles() {
    console.log('--- PROFILES ---');
    const { data: profiles, error } = await supabase.from('profiles').select('id, full_name, role, current_organization_id');
    if (error) console.error(error);
    else {
        profiles.forEach(p => {
            console.log(`${p.full_name} | Org: ${p.current_organization_id} | Role: ${p.role}`);
        });
    }
}

checkProfiles();
