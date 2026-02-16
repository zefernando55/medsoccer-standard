require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    const { data, error } = await supabase.rpc('get_table_info', { table_name: 'staff' });
    if (error) {
        // If RPC doesn't exist, try a direct query to information_schema
        const { data: cols, error: colError } = await supabase
            .from('information_schema.columns')
            .select('column_name, is_nullable, column_default, data_type')
            .eq('table_name', 'staff')
            .eq('table_schema', 'public');

        if (colError) {
            console.log('Error:', colError.message);
        } else {
            console.log('Staff Columns:', cols);
        }
    } else {
        console.log('Staff Info:', data);
    }
}

check();
