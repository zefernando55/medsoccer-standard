require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    console.log('--- USER PROFILE AND ORG ---');
    const { data: profiles, error } = await supabase.from('profiles').select('id, email, full_name, current_organization_id, role');
    if (error) console.error(error);
    else {
        profiles.forEach(p => {
            console.log(`${p.full_name} (${p.email}) | Current Org: ${p.current_organization_id} | Role: ${p.role}`);
        });
    }
}

check();
