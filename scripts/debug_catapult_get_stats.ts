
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
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    console.log('Testing GET /activities/{id}/stats...')
    const res = await fetch(`${catapultUrl}/activities/1468b9c4-0200-40b8-84ec-5975db52bb70/stats`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })
    console.log('Status:', res.status)
    const data = await res.json()
    console.log('Data sample:', JSON.stringify(data.data ? data.data[0] : data, null, 2))
}

debugCatapult()
