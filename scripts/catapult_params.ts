import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function test() {
    console.log('Fetching config...')
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()
    const api_token = config.credentials.api_token
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

    console.log('Fetching params...')
    const res = await fetch(`${catapultUrl}/parameters`, {
        headers: { 'Authorization': `Bearer ${api_token}` }
    })

    const params = await res.json()
    console.log('Searching for percents:')
    params.forEach((p: any) => {
        if (p.name.toLowerCase().includes('percent') || p.name.toLowerCase().includes('%') || p.name.toLowerCase().includes('heart') || p.name.toLowerCase().includes('hr') || p.name.toLowerCase().includes('red')) {
            console.log(p.id, p.name)
        }
    })
}
test()
