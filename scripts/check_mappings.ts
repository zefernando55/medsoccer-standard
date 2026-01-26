
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkMappings() {
    const { data: mappings, error } = await supabase.from('external_mappings').select('*')
    console.log('Mappings:', JSON.stringify(mappings, null, 2))
}

checkMappings()
