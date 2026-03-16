
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
async function check() {
    const { data: players } = await supabase.from('players').select('id, name, position').order('created_at', { ascending: false }).limit(5);
    console.log('Recent Players:', players);
}
check();

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
async function check() {
    const { data: players } = await supabase.from('players').select('id, name, position, user_id').eq('name', 'German Parreño');
    console.log('German Players:', players);
}
check();

