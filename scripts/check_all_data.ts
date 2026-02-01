
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function checkRecentData() {
    console.log('--- BUSCANDO CARGAS ÚLTIMAS 48 HORAS ---')
    const today = new Date().toISOString().split('T')[0]
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0]

    const { data: gps, error } = await supabase
        .from('external_load')
        .select('*, players(name)')
        .gte('date', yesterday)
        .order('date', { ascending: false })
        .limit(20)

    if (error) {
        console.error('Error fetching data:', error)
        return
    }

    if (!gps || gps.length === 0) {
        console.log('❌ No hay datos en las últimas 48 horas en la base de datos.')

        // Vamos a ver si hay datos alguna vez
        const { count } = await supabase.from('external_load').select('*', { count: 'exact', head: true })
        console.log(`Total registros en tabla: ${count}`)
        return
    }

    console.log(`✅ Encontrados ${gps.length} registros recientes.`)
    gps.forEach(g => {
        console.log(`Jugador: ${(g.players as any).name} | Fecha: ${g.date} | Hora: ${g.start_time} | Dist: ${g.total_distance} | Acc: ${g.accelerations} | HSR: ${g.hsr_total}`)
    })
}

checkRecentData()
