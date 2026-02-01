
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function debugSync() {
    console.log('--- DEBUG SYNC CATAPULT ---')

    // 1. Check Config
    const { data: config } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'catapult')
        .single()

    if (!config) {
        console.error('❌ No se encontró configuración de Catapult')
        return
    }
    console.log('✅ Configuración encontrada')
    console.log('Mapeos actuales:', JSON.stringify(config.mappings, null, 2))

    // 2. Check Player Mappings
    const { data: mappings } = await supabase
        .from('player_external_mapping')
        .select('player_id, external_id')
        .eq('platform_name', 'catapult')

    if (!mappings || mappings.length === 0) {
        console.error('❌ No hay jugadores mapeados. Debes vincular los jugadores primero.')
        return
    }
    console.log(`✅ ${mappings.length} jugadores mapeados encontrados`)

    // 3. Try to fetch activities
    const { api_token } = config.credentials
    const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`
    const syncFrom = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] // 7 dias para debug

    console.log(`Buscando actividades desde ${syncFrom}...`)
    try {
        const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${syncFrom}&limit=10`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })
        const activities = await activitiesRes.json() as any[]

        if (!Array.isArray(activities)) {
            console.error('❌ Error al obtener actividades:', activities)
            return
        }

        console.log(`✅ Se encontraron ${activities.length} actividades en Catapult.`)

        for (const act of activities) {
            console.log(`- Actividad: ${act.name} (${act.id}) Fecha: ${new Date(act.start_time * 1000).toLocaleDateString()}`)
        }

        if (activities.length > 0) {
            const activity = activities[0]
            console.log(`Probando a obtener stats para la actividad: ${activity.name}`)

            const userMappings = config.mappings || {}
            const allRequestedParams = Array.from(new Set([
                'total_distance', 'max_velocity',
                ...Object.values(userMappings).filter(Boolean) as string[]
            ]))

            const statsRes = await fetch(`${catapultUrl}/stats`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${api_token}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    filters: [{ name: 'activity_id', values: [activity.id], comparison: '=' }],
                    group_by: ['athlete'],
                    parameters: allRequestedParams,
                    source: 'cached_stats'
                })
            })

            if (!statsRes.ok) {
                console.error(`❌ Error API Stats: ${statsRes.status}`)
                console.error(await statsRes.text())
                return
            }

            const athleteStats = await statsRes.json()
            console.log(`✅ Datos recibidos para ${athleteStats.length} atletas.`)

            if (athleteStats.length > 0) {
                console.log('Muestra de datos del primer atleta:', JSON.stringify(athleteStats[0], null, 2))

                // Verificar si el athlete_id coincide con algún mapeo
                const playerIds = mappings.map(m => m.external_id)
                const matchedStats = athleteStats.filter((s: any) => playerIds.includes(s.athlete_id))
                console.log(`De los ${athleteStats.length} atletas en Catapult, ${matchedStats.length} coinciden con tus jugadores en Medsoccer.`)

                if (matchedStats.length === 0) {
                    console.log('IDs de atletas en esta actividad:', athleteStats.map((s: any) => s.athlete_id))
                    console.log('IDs de atletas mapeados en Medsoccer:', playerIds)
                }
            }
        }

    } catch (e) {
        console.error('❌ Error fatal:', e)
    }
}

debugSync()
