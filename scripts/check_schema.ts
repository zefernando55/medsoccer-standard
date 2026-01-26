
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkSchema() {
    const { data: players, error: pError } = await supabase.from('players').select('*').limit(1)
    console.log('Player Example:', players?.[0])

    const { data: load, error: lError } = await supabase.from('external_load').select('*').limit(1)
    console.log('External Load Example:', load?.[0])
}

checkSchema()
