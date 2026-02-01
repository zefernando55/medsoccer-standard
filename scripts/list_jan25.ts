
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function listActivities() {
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6/activities?limit=100`
    const actRes = await fetch(catapultUrl, { headers: { 'Authorization': `Bearer ${api_token}` } })
    const activities = await actRes.json()

    const jan25 = activities.filter((a: any) => {
        const d = new Date(a.start_time * 1000).toISOString().split('T')[0]
        return d === '2026-01-25'
    })

    console.log(JSON.stringify(jan25, null, 2))
}

listActivities()
