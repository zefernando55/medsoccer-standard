
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import * as fs from 'fs'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function dumpParams() {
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
    const content = params.map((p: any) => `${p.name} | ${p.id}`).join('\n')
    fs.writeFileSync('catapult_params_dump.txt', content)
    console.log('Dumped all parameters to catapult_params_dump.txt')
}

dumpParams()
