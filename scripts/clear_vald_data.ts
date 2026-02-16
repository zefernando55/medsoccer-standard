import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

async function clearValdData() {
    const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    console.log('--- CLEARING VALD DATA (ForceDecks & Dynamo) ---')

    const { error, count } = await supabase
        .from('vald_tests')
        .delete()
        .or('device.ilike.%ForceDecks%,device.ilike.%Dynamo%')

    if (error) {
        console.error('Error deleting data:', error)
    } else {
        console.log(`Successfully deleted ${count} records.`)
    }
}

clearValdData()
