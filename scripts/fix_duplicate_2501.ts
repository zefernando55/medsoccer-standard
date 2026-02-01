
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function fixDuplicates() {
    const date = '2026-01-25'

    // Buscar todos los registros de ese día
    const { data: records, error } = await supabase
        .from('external_load')
        .select('*')
        .eq('date', date)

    if (error) {
        console.error(error)
        return
    }

    const playerRecords = new Map<string, any[]>()
    records.forEach(r => {
        if (!playerRecords.has(r.player_id)) playerRecords.set(r.player_id, [])
        playerRecords.get(r.player_id)!.push(r)
    })

    for (const [playerId, recs] of playerRecords.entries()) {
        if (recs.length > 1) {
            console.log(`Jugador ${playerId} tiene ${recs.length} sesiones el día ${date}`)

            // Si hay una de tipo 'match', borrar las demás
            const matchSession = recs.find(r => r.session_type === 'match')
            if (matchSession) {
                const toDelete = recs.filter(r => r.id !== matchSession.id)
                console.log(`   Borrando ${toDelete.length} sesiones duplicadas (manteniendo 'match')`)
                for (const d of toDelete) {
                    await supabase.from('external_load').delete().eq('id', d.id)
                }
            } else {
                // Si no hay match, borrar todas menos la más reciente o la que tenga más distancia
                const sorted = recs.sort((a, b) => (b.total_distance || 0) - (a.total_distance || 0))
                const toDelete = sorted.slice(1)
                console.log(`   Borrando ${toDelete.length} sesiones duplicadas (manteniendo la de mayor distancia)`)
                for (const d of toDelete) {
                    await supabase.from('external_load').delete().eq('id', d.id)
                }
            }
        }
    }
    console.log('Limpieza completada.')
}

fixDuplicates()
