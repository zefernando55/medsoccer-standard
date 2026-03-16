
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
    const { data: columns } = await supabase.rpc('get_table_columns', { table_name: 'players' });
    console.log('Columns:', columns);
}
// check(); // If RPC doesn't exist, let's just fetch one player record
async function checkRecord() {
    const { data } = await supabase.from('players').select('*').limit(1);
    console.log('Keys in player record:', Object.keys(data[0] || {}));
}
checkRecord();

