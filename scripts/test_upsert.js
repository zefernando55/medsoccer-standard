
const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function testUpsert() {
    const record = {
        player_id: "826e93b6-c91d-4183-8821-a57ea2a6bf31",
        test_date: "2026-02-08",
        test_time: "12:00:00",
        device: "ForceFrame",
        test_type: "Strength",
        movement: "TestUpsert",
        organization_id: "00000000-0000-0000-0000-000000000001"
    }

    console.log("Upserting...")
    const { error } = await supabase.from('vald_tests').upsert(record, {
        onConflict: 'player_id,test_date,test_type,device'
    })

    if (error) {
        console.log("Upsert failed!")
        console.log("Error Msg:", error.message)
    } else {
        console.log("✅ Upsert success!")
    }

    // Cleanup
    await supabase.from('vald_tests').delete().eq('movement', 'TestUpsert')
}

testUpsert()
