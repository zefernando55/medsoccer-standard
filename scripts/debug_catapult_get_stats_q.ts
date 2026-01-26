
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function debugCatapult() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6/stats`

    // Try a broad GET request for statistics
    const url = `${catapultUrl}?filter[start_time]=>1769212800&group_by=athlete_id,activity_id&stats=total_distance,velocity_max,player_load`
    console.log(`Trying URL: ${url}`)

    const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
    })

    console.log('Status:', res.status)
    const data = await res.json()
    console.log('Data count:', data.data?.length)
    if (data.data?.length > 0) {
        console.log('Sample:', data.data[0])
    } else {
        console.log('Full Response:', JSON.stringify(data, null, 2))
    }
}

debugCatapult()
