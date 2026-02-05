
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function debugData() {
    console.log("Checking columns in external_load...")
    const { data: cols, error: colError } = await supabase.rpc('get_table_columns', { table_name: 'external_load' })
    if (colError) {
        // Fallback: Just try to select them
        console.log("RPC get_table_columns failed, trying direct select...")
    }

    const { data: records, error } = await supabase
        .from('external_load')
        .select('date, session_type, session_label, catapult_tags')
        .order('date', { ascending: false })
        .limit(5)

    if (error) {
        console.error("Error fetching data:", error.message)
    } else {
        console.log("Latest records in external_load:")
        console.table(records)
    }
}

debugData()
