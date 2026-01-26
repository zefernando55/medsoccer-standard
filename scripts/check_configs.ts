
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkConfigs() {
    const { data, error } = await supabase
        .from('integrations_config')
        .select('*')

    if (error) {
        console.error('Error fetching configs:', error)
        return
    }

    console.log(JSON.stringify(data, null, 2))
}

checkConfigs()
