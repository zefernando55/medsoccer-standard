require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
    console.log('--- STAFF DATA ---');
    const { data: staff, error: staffError } = await supabase.from('staff').select('*');
    if (staffError) console.error('Staff Error:', staffError);
    else console.log('Staff Records:', staff);

    console.log('\n--- TREATMENTS SCHEMA ---');
    const { data: cols, error: colError } = await supabase
        .rpc('get_table_columns', { table_name: 'treatments' }); // Assuming get_table_columns might exist or fail

    if (colError) {
        // Fallback to information_schema via query if possible (might require a custom RPC)
        console.log('Querying information_schema for treatments...');
        const { data: infoCols, error: infoError } = await supabase.from('information_schema.columns')
            .select('column_name')
            .eq('table_name', 'treatments')
            .eq('table_schema', 'public');

        if (infoError) {
            console.log('Could not query information_schema directly. Trying to select 0 rows.');
            const { data: dummy, error: dummyError } = await supabase.from('treatments').select('*').limit(0);
            if (dummyError) console.log('Treatments error:', dummyError.message);
            else console.log('Treatments columns (from select):', Object.keys(dummy[0] || {}));
        } else {
            console.log('Treatments columns:', infoCols.map(c => c.column_name));
        }
    } else {
        console.log('Treatments columns:', cols);
    }
}

check();
