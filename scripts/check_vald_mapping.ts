
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkValdMapping() {
    const { data: mappings, error } = await supabase
        .from('player_external_mapping')
        .select('*')
        .eq('platform_name', 'vald')

    console.log('VALD Mappings:', mappings)
}

checkValdMapping()
