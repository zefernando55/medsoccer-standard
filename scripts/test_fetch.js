require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    console.log('--- TESTING TREATMENTS FETCH ---');
    // Try to replicate the query in page.tsx
    const { data, error } = await supabase
        .from('treatments')
        .select(`
            *,
            player:players(id, name, number),
            staff:staff(id, first_name, last_name)
        `)
        .limit(1);

    if (error) {
        console.error('Fetch Error:', error.message);
        if (error.message.includes('fisio')) {
            console.log('Detected issue with fisio join!');
        }
    } else {
        console.log('Fetch successful!');
    }

    console.log('\n--- CHECKING STAFF FOR ORG ---');
    const { data: orgs } = await supabase.from('organizations').select('id, name');
    console.log('Orgs:', orgs);

    const { data: staffCount } = await supabase.from('staff').select('id', { count: 'exact' });
    console.log('Total staff count:', staffCount?.length);
}

check();
