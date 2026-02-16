import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing Supabase environment variables')
    process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function resetMappings() {
    console.log('Resetting MX3 player mappings...')
    const { error } = await supabase
        .from('player_external_mapping')
        .delete()
        .eq('platform_name', 'mx3')

    if (error) {
        console.error('Error resetting mappings:', error)
    } else {
        console.log('Successfully reset MX3 mappings.')
    }
}

resetMappings()
