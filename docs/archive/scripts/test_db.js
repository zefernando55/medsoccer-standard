import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function check() {
    const { data: sData, error: sErr } = await supabase.from('sessions').select('*').limit(5);
    console.log('Sessions length (service_role):', sData?.length);
    if(sData?.length > 0) {
        console.log('Sample session:', sData[0]);
    }

    const { data: elData, error: elErr } = await supabase.from('external_load').select('*').limit(5);
    console.log('\nExternal Load length (service_role):', elData?.length);
    if(elData?.length > 0) {
        console.log('Sample external load:', elData[0]);
    }
}
check();
