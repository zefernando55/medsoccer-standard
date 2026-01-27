import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function checkExternalLoad() {
    const { data, error } = await supabase
        .from('external_load')
        .select('*')
        .limit(1)

    console.log('Data:', JSON.stringify(data, null, 2))
    console.log('Error:', error)
}

checkExternalLoad()
