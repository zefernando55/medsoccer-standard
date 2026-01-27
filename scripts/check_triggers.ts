import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function checkTriggers() {
    // Query to get all triggers on the treatments table
    const { data, error } = await supabase.rpc('exec_sql', {
        sql: `
            SELECT 
                tgname as trigger_name,
                tgtype,
                proname as function_name,
                pg_get_triggerdef(t.oid) as trigger_definition
            FROM pg_trigger t
            JOIN pg_class c ON t.tgrelid = c.oid
            JOIN pg_proc p ON t.tgfoid = p.oid
            WHERE c.relname = 'treatments'
            AND tgname NOT LIKE 'RI_%'
            ORDER BY tgname;
        `
    })

    if (error) {
        console.error('Error querying triggers:', error)

        // Alternative: use a simpler query
        const { data: altData, error: altError } = await supabase
            .from('pg_trigger')
            .select('*')

        console.log('Alternative query result:', altData, altError)
        return
    }

    console.log('Triggers on treatments table:')
    console.log(JSON.stringify(data, null, 2))
}

checkTriggers()
