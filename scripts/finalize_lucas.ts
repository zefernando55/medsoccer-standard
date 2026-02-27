
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function finalize() {
    const { error } = await supabase.from('player_external_mapping').upsert({
        player_id: '979bca84-62a1-4122-8171-7ff83349388e',
        platform_name: 'catapult',
        external_id: 'aaa56032-0088-4c2d-b751-40c79d6e6cc9',
        external_name: 'Lucas Noubi',
        organization_id: 'd901de0a-c07a-4c22-990a-f000b0101010'
    }, { onConflict: 'player_id,platform_name' })
    if (error) console.error(error)
    else console.log('Catapult mapping OK')
}

finalize()
