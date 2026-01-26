
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function exploreCatapult() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    if (!config) return

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    console.log('Fetching available stats...')
    const statsRes = await fetch(`${catapultUrl}/stats`, {
        headers: {
            'Authorization': `Bearer ${api_token}`,
            'Accept': 'application/json'
        }
    })
    const stats = await statsRes.json()
    console.log('Response:', JSON.stringify(stats, null, 2))
}

exploreCatapult()
