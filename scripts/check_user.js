const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function check() {
    const { data: profiles, error } = await supabase.from('profiles').select('email, current_organization_id').eq('email', 'zefernando55@gmail.com').single();
    console.log('User Profile:', profiles);

    const { data: orgs } = await supabase.from('organizations').select('id, name');
    console.log('Organizations:', orgs);
}

check();
