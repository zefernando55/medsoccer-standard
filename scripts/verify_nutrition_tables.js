
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function checkTables() {
    const tables = ['nutrition_supplements', 'hydration_logs', 'weekly_menus', 'daily_menu_options', 'player_menu_selections']

    for (const table of tables) {
        const { data, error } = await supabase
            .from(table)
            .select('*')
            .limit(1)

        if (error) {
            console.log(`❌ Table ${table}: ${error.message} (${error.code})`)
        } else {
            console.log(`✅ Table ${table}: Existe`)
        }
    }
}

checkTables()
