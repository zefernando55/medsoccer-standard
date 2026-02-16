import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
    process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function debugOrganization() {
    // Check the organization in question
    const orgId = '62ea2b16-0b47-4f93-95ce-2ac155b5f018'

    const { data: org } = await supabase.from('organizations').select('name').eq('id', orgId).single()
    console.log(`Org Name: ${org?.name || 'Unknown'}`)

    const { count: playerCount } = await supabase
        .from('players')
        .select('*', { count: 'exact', head: true })
        .eq('organization_id', orgId)
        .is('deleted_at', null)

    console.log(`Players in this Org: ${playerCount}`)

    if (playerCount === 0) {
        const { data: somePlayers } = await supabase.from('players').select('name, organization_id').limit(5)
        console.log('Sample players in system:', somePlayers)
    }
}

debugOrganization()
