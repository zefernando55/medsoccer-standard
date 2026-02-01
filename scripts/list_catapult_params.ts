
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function getParams() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const res = await fetch('https://connect-eu.catapultsports.com/api/v6/parameters', {
        headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
    })

    const params = await res.json()
    console.log('Searching for "acc/dec" parameters...')
    params.forEach((p: any) => {
        const name = p.name.toLowerCase()
        if (name.includes('acc') || name.includes('dec')) {
            console.log(`${p.name} -> ${p.id}`)
        }
    })
}

getParams()
