
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function listMappings() {
    console.log('--- LISTADO DE VINCULACIÓN DE JUGADORES (Catapult) ---')

    // 1. Obtener perfiles internos
    const { data: internalPlayers } = await supabase
        .from('players')
        .select('id, name')
        .is('deleted_at', null)

    // 2. Obtener mapeos
    const { data: mappings } = await supabase
        .from('player_external_mapping')
        .select('*')
        .eq('platform_name', 'catapult')

    if (!mappings || mappings.length === 0) {
        console.log('No hay mapeos guardados en la tabla player_external_mapping.')
    } else {
        console.table(mappings.map(m => {
            const player = internalPlayers?.find(p => p.id === m.player_id)
            return {
                'Jugador Medsoccer': player?.name || 'Desconocido',
                'ID Catapult (Largo)': m.external_id,
                'ID Catapult (Corto)': m.external_short_id || 'N/A'
            }
        }))
    }

    // 3. Obtener configuración de métricas
    const { data: config } = await supabase
        .from('integrations_config')
        .select('mappings')
        .eq('platform', 'catapult')
        .single()

    console.log('\n--- EQUIVALENCIAS DE MÉTRICAS ACTUALES ---')
    if (config?.mappings) {
        console.log(JSON.stringify(config.mappings, null, 2))
    } else {
        console.log('No hay métricas mapeadas aún.')
    }
}

listMappings()
