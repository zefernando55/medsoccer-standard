
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function inspectFinalData() {
    console.log('--- INSPECCIÓN DE DATOS POST-SYNC ---')

    // 1. Ver los últimos 10 registros de hoy o ayer
    const { data: records, error } = await supabase
        .from('external_load')
        .select(`
            id, 
            date, 
            start_time, 
            total_distance, 
            max_speed, 
            accelerations, 
            decelerations,
            hsr_total,
            players (name)
        `)
        .order('date', { ascending: false })
        .order('start_time', { ascending: false })
        .limit(20)

    if (error) {
        console.error('Error:', error)
        return
    }

    if (!records || records.length === 0) {
        console.log('No se encontraron registros.')
        return
    }

    console.log(`Encontrados ${records.length} registros recientes:`)
    records.forEach(r => {
        console.log(`- [${r.date} ${r.start_time}] Jugador: ${(r.players as any)?.name} | Dist: ${r.total_distance} | Vmax: ${r.max_speed} | Acc: ${r.accelerations} | Dec: ${r.decelerations} | HSR: ${r.hsr_total}`)
    })

    // 2. Contar registros totales para ver si hay una explosión de datos
    const { count } = await supabase
        .from('external_load')
        .select('*', { count: 'exact', head: true })

    console.log(`\nTotal de registros en la tabla external_load: ${count}`)
}

inspectFinalData()
