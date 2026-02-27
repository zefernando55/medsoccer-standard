
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function check() {
    const { data: players } = await supabase.from('players').select('name, organization_id')
    console.log(`Total players: ${players?.length}`)

    const depor = players?.filter(p => p.organization_id === 'd901de0a-c07a-4c22-990a-f000b0101010')
    console.log(`Players in Deportivo: ${depor?.length}`)
    depor?.forEach(p => console.log(`- ${p.name}`))

    const lucas = players?.find(p => p.name.includes('Lucas'))
    console.log(`Any Lucas? ${lucas ? lucas.name : 'No'}`)
}

check()
