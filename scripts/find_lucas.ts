
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function debugLucas() {
    console.log('Searching for Lucas Noubi...')
    const { data: players, error } = await supabase
        .from('players')
        .select('id, name, organization_id, deleted_at')
        .ilike('name', '%Lucas%')

    if (error) console.error(error)
    else {
        console.log(`Found ${players?.length} players with "Lucas":`)
        players?.forEach(p => console.log(`- ${p.name} (${p.id}) [Org: ${p.organization_id}] ${p.deleted_at ? '(Deleted)' : ''}`))
    }
}

debugLucas()
