
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function verifyMigrations() {
    console.log('--- VERIFICACIÓN DE MIGRACIONES EN SUPABASE ---\n')

    // 1. Verificar photo_url en exercises
    const { data: exercises, error: err1 } = await supabase
        .from('exercises')
        .select('id, name, photo_url')
        .limit(1)

    if (err1) {
        if (err1.message.includes('column "photo_url" does not exist')) {
            console.log('❌ Error: La columna "photo_url" NO existe en la tabla "exercises".')
        } else {
            console.log('❓ Error al consultar exercises:', err1.message)
        }
    } else {
        console.log('✅ Éxito: La columna "photo_url" existe en "exercises".')
    }

    // 2. Verificar start_time en external_load
    const { data: externalLoad, error: err2 } = await supabase
        .from('external_load')
        .select('id, start_time')
        .limit(1)

    if (err2) {
        if (err2.message.includes('column "start_time" does not exist')) {
            console.log('❌ Error: La columna "start_time" NO existe en la tabla "external_load".')
        } else {
            console.log('❓ Error al consultar external_load:', err2.message)
        }
    } else {
        console.log('✅ Éxito: La columna "start_time" existe en "external_load".')
    }

    // 3. Verificar mappings en integrations_config
    const { data: config, error: err3 } = await supabase
        .from('integrations_config')
        .select('id, mappings')
        .limit(1)

    if (err3) {
        if (err3.message.includes('column "mappings" does not exist')) {
            console.log('❌ Error: La columna "mappings" NO existe en la tabla "integrations_config".')
        } else {
            console.log('❓ Error al consultar integrations_config:', err3.message)
        }
    } else {
        console.log('✅ Éxito: La columna "mappings" existe en "integrations_config".')
    }

    // 4. Verificar mood_level en wellness_logs y restricción unique
    const { data: wellness, error: err4 } = await supabase
        .from('wellness_logs')
        .select('id, mood_level')
        .limit(1)

    if (err4) {
        if (err4.message.includes('column "mood_level" does not exist')) {
            console.log('❌ Error: La columna "mood_level" NO existe en la tabla "wellness_logs".')
        } else {
            console.log('❓ Error al consultar wellness_logs:', err4.message)
        }
    } else {
        console.log('✅ Éxito: La columna "mood_level" existe en "wellness_logs".')
    }

    console.log('\n--- FIN DE LA VERIFICACIÓN ---')
}

verifyMigrations()
