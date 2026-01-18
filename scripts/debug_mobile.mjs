import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import fs from 'fs'

const env = dotenv.parse(fs.readFileSync('.env.local'))
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

async function debugMobileView() {
    // 1. Ver perfiles de Staff (para saber con qué usuarios probar)
    console.log("--- PROFILES (STAFF) ---")
    const { data: staffProfiles } = await supabase
        .from('profiles')
        .select('id, email, role')
        .in('role', ['admin', 'physiotherapist', 'readaptation', 'doctor'])
    console.table(staffProfiles)

    // 2. Ver Jugador Test y su user_id
    console.log("\n--- JUGADOR TEST ---")
    const { data: testPlayer } = await supabase
        .from('players')
        .select('id, name, user_id')
        .ilike('name', '%test%')
    console.table(testPlayer)

    // 3. Ver Eventos de entrenamiento de equipo (Parent y Children)
    console.log("\n--- TEAM TRAINING EVENTS ---")
    const { data: teamEvents } = await supabase
        .from('calendar_events')
        .select('id, title, event_type, player_id, parent_event_id, is_team_event')
        .eq('event_type', 'team_training')
        .limit(10)
    console.table(teamEvents)

    // 4. Ver Citas del Jugador Test
    if (testPlayer && testPlayer.length > 0) {
        console.log("\n--- TEST PLAYER EVENTS (Individual & Team) ---")
        const { data: playerEvents } = await supabase
            .from('calendar_events')
            .select('id, title, event_type, player_id, parent_event_id')
            .eq('player_id', testPlayer[0].id)
        console.table(playerEvents)
    }
}

debugMobileView()
