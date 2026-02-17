import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function checkMiguelLoureiro() {
    console.log('🔍 Verificando credenciales de Miguel Loureiro en Catapult...\n')

    try {
        // 1. Buscar a Miguel Loureiro en la base de datos
        const { data: players, error: playerError } = await supabase
            .from('players')
            .select('*')
            .ilike('name', '%miguel%loureiro%')

        if (playerError) throw playerError

        if (!players || players.length === 0) {
            console.log('❌ No se encontró a Miguel Loureiro en la base de datos')
            return
        }

        console.log(`✅ Jugador encontrado:`)
        players.forEach(p => {
            console.log(`   - ID: ${p.id}`)
            console.log(`   - Nombre: ${p.name}`)
            console.log(`   - Número: ${p.number}`)
            console.log(`   - Organización: ${p.organization_id}\n`)
        })

        const miguelId = players[0].id
        const orgId = players[0].organization_id

        // 2. Verificar mapeo externo de Catapult
        const { data: mapping, error: mappingError } = await supabase
            .from('player_external_mapping')
            .select('*')
            .eq('player_id', miguelId)
            .eq('platform_name', 'catapult')
            .maybeSingle()

        if (mappingError) throw mappingError

        if (!mapping) {
            console.log('❌ NO HAY MAPEO DE CATAPULT para Miguel Loureiro')
            console.log('   Necesitas crear un mapeo en Settings > Integraciones\n')

            // Buscar atletas en Catapult para ayudar
            await listCatapultAthletes(orgId)
            return
        }

        console.log(`✅ Mapeo de Catapult encontrado:`)
        console.log(`   - External ID: ${mapping.external_id}`)
        console.log(`   - External Name: ${mapping.external_name || 'N/A'}`)
        console.log(`   - Created: ${mapping.created_at}\n`)

        // 3. Verificar datos de carga externa
        const { data: externalLoad, error: loadError } = await supabase
            .from('external_load')
            .select('*')
            .eq('player_id', miguelId)
            .order('date', { ascending: false })
            .limit(10)

        if (loadError) throw loadError

        if (!externalLoad || externalLoad.length === 0) {
            console.log('❌ NO HAY DATOS DE CARGA EXTERNA para Miguel Loureiro')
            console.log('   Posibles causas:')
            console.log('   1. El external_id en el mapeo es incorrecto')
            console.log('   2. No se ha ejecutado la sincronización de Catapult')
            console.log('   3. Miguel no tiene datos en Catapult para las fechas sincronizadas\n')

            // Verificar si el external_id existe en Catapult
            await verifyCatapultAthlete(orgId, mapping.external_id)
        } else {
            console.log(`✅ Datos de carga externa encontrados (${externalLoad.length} registros recientes):`)
            externalLoad.forEach(d => {
                console.log(`   - Fecha: ${d.date}`)
                console.log(`     Tipo: ${d.session_type}`)
                console.log(`     Distancia: ${d.total_distance}m`)
                console.log(`     HSR: ${d.hsr_distance}m`)
                console.log(`     Sprints: ${d.sprint_distance}m`)
                console.log(`     Player Load: ${d.player_load}\n`)
            })
        }

    } catch (error: any) {
        console.error('❌ Error:', error.message)
    }
}

async function listCatapultAthletes(orgId: string) {
    console.log('📋 Listando atletas disponibles en Catapult...\n')

    try {
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .eq('organization_id', orgId)
            .single()

        if (!config || !config.api_key) {
            console.log('❌ No hay configuración de Catapult')
            return
        }

        const response = await fetch('https://connect-eu.catapultsports.com/api/v6/athletes', {
            headers: {
                'Authorization': `Bearer ${config.api_key}`,
                'Accept': 'application/json'
            }
        })

        if (!response.ok) {
            console.log(`❌ Error al obtener atletas: ${response.status}`)
            return
        }

        const athletes = await response.json()
        console.log(`✅ Atletas en Catapult (${athletes.length}):`)
        athletes.forEach((a: any) => {
            console.log(`   - ID: ${a.id}`)
            console.log(`     Nombre: ${a.first_name} ${a.last_name}`)
            console.log(`     Email: ${a.email || 'N/A'}`)
            console.log(`     Activo: ${a.is_active ? 'Sí' : 'No'}\n`)
        })

    } catch (error: any) {
        console.error('❌ Error listando atletas:', error.message)
    }
}

async function verifyCatapultAthlete(orgId: string, athleteId: string) {
    console.log(`🔍 Verificando atleta ${athleteId} en Catapult...\n`)

    try {
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .eq('organization_id', orgId)
            .single()

        if (!config || !config.api_key) {
            console.log('❌ No hay configuración de Catapult')
            return
        }

        const response = await fetch(`https://connect-eu.catapultsports.com/api/v6/athletes/${athleteId}`, {
            headers: {
                'Authorization': `Bearer ${config.api_key}`,
                'Accept': 'application/json'
            }
        })

        if (!response.ok) {
            console.log(`❌ El atleta ${athleteId} NO EXISTE en Catapult (${response.status})`)
            console.log('   El external_id en el mapeo es INCORRECTO\n')
            return
        }

        const athlete = await response.json()
        console.log(`✅ Atleta encontrado en Catapult:`)
        console.log(`   - ID: ${athlete.id}`)
        console.log(`   - Nombre: ${athlete.first_name} ${athlete.last_name}`)
        console.log(`   - Email: ${athlete.email || 'N/A'}`)
        console.log(`   - Activo: ${athlete.is_active ? 'Sí' : 'No'}\n`)

    } catch (error: any) {
        console.error('❌ Error verificando atleta:', error.message)
    }
}

checkMiguelLoureiro()
