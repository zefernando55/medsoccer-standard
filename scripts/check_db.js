const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function check() {
    const { data: phases, error } = await supabase.from('methodology_phases').select('*').limit(5);
    console.log('Phases Sample:', phases);
    if (error) console.error('Error:', error);
}

check();
