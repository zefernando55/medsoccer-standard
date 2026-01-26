
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function checkData() {
    console.log('--- Checking external_load ---')
    const { data: load, count: loadCount } = await supabase
        .from('external_load')
        .select('*', { count: 'exact', head: false })
        .limit(5)

    console.log('Total external_load records:', loadCount)
    if (load && load.length > 0) {
        console.log('Sample load records:', JSON.stringify(load, null, 2))
    }

    console.log('\n--- Checking vald_tests ---')
    const { data: vald, count: valdCount } = await supabase
        .from('vald_tests')
        .select('*', { count: 'exact', head: false })
        .limit(5)

    console.log('Total vald_tests records:', valdCount)
    if (vald && vald.length > 0) {
        console.log('Sample vald records:', JSON.stringify(vald, null, 2))
    }

    console.log('\n--- Checking player mappings ---')
    const { data: mappings } = await supabase
        .from('player_external_mapping')
        .select('*')

    console.log('Total mappings:', mappings?.length)
}

checkData()
