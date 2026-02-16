
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY // Use service role to bypass RLS for checking

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing env vars')
    process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkData() {
    console.log('--- Checking Players & Salaries ---')

    // 1. Check if we can select monthly_salary
    const { data: players, error: playersError } = await supabase
        .from('players')
        .select('id, name, monthly_salary')
        .not('monthly_salary', 'is', null)
        .gt('monthly_salary', 0)
        .limit(5)

    if (playersError) {
        console.error('Error fetching players (likely column missing):', playersError.message)
        console.log('Reason: The migration to add "monthly_salary" might not have been applied yet.')
        return
    }

    console.log(`Found ${players.length} players with salary > 0.`)
    if (players.length > 0) {
        console.log('Sample:', players)
    } else {
        console.log('No players found with a salary set.')
    }

    console.log('\n--- Checking Injuries ---')
    const { data: injuries, error: injuriesError } = await supabase
        .from('injuries')
        .select('id, injury_date, competitive_discharge_date, player_id')
        .limit(5)

    if (injuriesError) {
        console.error('Error fetching injuries:', injuriesError.message)
        return
    }

    console.log(`Found ${injuries.length} total injuries sample.`)

    console.log('\n--- CONCLUSION ---')
    if (players.length === 0) {
        console.log('The cost is 0 because no players have a "monthly_salary" assigned yet.')
        console.log('Action: Edit a player profile and set a salary.')
    }
}

checkData()
