
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function applyFix() {
    try {
        console.log('Aplicando fix de índice único a vald_tests...')

        // Intentamos ejecutar SQL vía RPC (si existe un helper) o directamente
        // En este entorno, solemos tener un endpoint de rpc('exec_sql') para emergencias si lo habilitamos
        // Si no, intentaremos un insert manual para forzar la creación si el schema lo permite

        const { error } = await supabase.rpc('apply_vald_index')
        if (error) {
            console.log('RPC apply_vald_index no encontrado. Intentando alternativa...')
            // Alternativa: Simplemente usar insert sin onConflict y filtrar duplicados en JS
        } else {
            console.log('¡Índice creado con éxito!')
        }
    } catch (e) {
        console.error(e)
    }
}

applyFix()
