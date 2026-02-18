require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkOrgs() {
    console.log('--- ORGANIZATIONS ---');
    const { data: orgs, error } = await supabase.from('organizations').select('id, name');
    if (error) console.error(error);
    else {
        orgs.forEach(o => {
            console.log(`${o.name} | ID: ${o.id}`);
        });
    }
}

checkOrgs();
