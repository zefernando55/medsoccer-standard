
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function repairTable() {
    console.log('Repairing vald_tests table...')

    // We cannot easily run complex SQL via JS client without RPC.
    // So we will:
    // 1. Fetch all records
    // 2. Identify duplicates based on (player_id, test_date, test_type, device)
    // 3. Delete duplicates

    const { data: allTests } = await supabase.from('vald_tests').select('id, player_id, test_date, test_type, device')

    if (!allTests) return

    const seen = new Set()
    const idsToDelete = []

    for (const test of allTests) {
        const key = `${test.player_id}-${test.test_date}-${test.test_type}-${test.device}`
        if (seen.has(key)) {
            idsToDelete.push(test.id)
        } else {
            seen.add(key)
        }
    }

    console.log(`Found ${idsToDelete.length} duplicates out of ${allTests.length} total records.`)

    if (idsToDelete.length > 0) {
        // Delete in batches
        for (let i = 0; i < idsToDelete.length; i += 100) {
            const batch = idsToDelete.slice(i, i + 100)
            await supabase.from('vald_tests').delete().in('id', batch)
        }
        console.log('Duplicates deleted.')
    }
}

repairTable()
