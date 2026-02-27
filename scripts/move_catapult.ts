
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function move() {
    const catapultId = 'aaa56032-0088-4c2d-b751-40c79d6e6cc9'
    const lucasId = '979bca84-62a1-4122-8171-7ff83349388e'
    const orgId = 'd901de0a-c07a-4c22-990a-f000b0101010'

    await supabase.from('player_external_mapping').delete().eq('external_id', catapultId).eq('platform_name', 'catapult')

    const { error } = await supabase.from('player_external_mapping').upsert({
        player_id: lucasId,
        platform_name: 'catapult',
        external_id: catapultId,
        external_name: 'Lucas Noubi',
        organization_id: orgId
    }, { onConflict: 'player_id,platform_name' })

    if (error) console.error(error)
    else console.log('Catapult Moved to Lucas Noubi')
}

move()
