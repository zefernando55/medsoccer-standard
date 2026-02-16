require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    const { data: userProfile } = await supabase.from('profiles').select('email, current_organization_id').eq('email', 'zefernando55@icloud.com').single();
    if (!userProfile) {
        console.log('User profile not found');
        return;
    }

    const targetOrg = userProfile.current_organization_id;
    console.log(`User ${userProfile.email} is in Org: ${targetOrg}`);

    const { data: staff } = await supabase.from('staff').select('*');
    console.log('Moving staff to correct org...');

    for (const s of staff) {
        if (s.organization_id !== targetOrg) {
            console.log(`Moving ${s.first_name} from ${s.organization_id} to ${targetOrg}`);
            const { error } = await supabase.from('staff').update({ organization_id: targetOrg }).eq('id', s.id);
            if (error) console.error('Move error:', error);
        }
    }
}

check();
