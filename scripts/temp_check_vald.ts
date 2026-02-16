
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function check() {
    const { count } = await supabase.from('players').select('*', { count: 'exact', head: true }).is('deleted_at', null);
    console.log('Total Players:', count);
}

check();
