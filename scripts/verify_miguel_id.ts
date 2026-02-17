import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function verifyMiguelId() {
    console.log('🔍 Verificando ID de Miguel Loureiro en Catapult...\n')

    try {
        // 1. Obtener configuración de Catapult
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .single()

        if (!config || !config.credentials?.api_token) {
            console.log('❌ No hay API Token de Catapult configurado')
            console.log('   Credentials:', config?.credentials)
            return
        }

        const apiToken = config.credentials.api_token
        console.log(`✅ API Token de Catapult encontrado: ***${apiToken.slice(-8)}\n`)

        // 2. Obtener mapeo de Miguel
        const { data: allMappings } = await supabase
            .from('player_external_mapping')
            .select('*, players!inner(name, number, id)')
            .eq('platform_name', 'catapult')

        const miguel = allMappings?.find((m: any) =>
            m.players?.name?.toLowerCase().includes('miguel') &&
            m.players?.name?.toLowerCase().includes('loureiro')
        )

        if (!miguel) {
            console.log('❌ No se encontró mapeo de Miguel Loureiro')
            console.log('   Mapeos disponibles:')
            allMappings?.forEach((m: any) => {
                console.log(`   - ${m.players?.name} (#${m.players?.number}): ${m.external_id}`)
            })
            return
        }

        console.log('📋 Mapeo actual de Miguel Loureiro:')
        console.log(`   - Nombre: ${miguel.players?.name}`)
        console.log(`   - Número: ${miguel.players?.number}`)
        console.log(`   - External ID: ${miguel.external_id}\n`)

        // 3. Listar TODOS los atletas en Catapult
        console.log('🔍 Buscando atletas en Catapult...\n')
        const response = await fetch('https://connect-eu.catapultsports.com/api/v6/athletes', {
            headers: {
                'Authorization': `Bearer ${apiToken}`,
                'Accept': 'application/json'
            }
        })

        if (!response.ok) {
            console.log(`❌ Error al obtener atletas: ${response.status}`)
            return
        }

        const athletes = await response.json()

        // Buscar a Miguel por nombre
        const miguelInCatapult = athletes.filter((a: any) =>
            (a.first_name?.toLowerCase().includes('miguel') && a.last_name?.toLowerCase().includes('loureiro')) ||
            a.email?.toLowerCase().includes('miguel') ||
            a.email?.toLowerCase().includes('loureiro')
        )

        console.log(`✅ Total de atletas en Catapult: ${athletes.length}\n`)

        if (miguelInCatapult.length === 0) {
            console.log('❌ NO se encontró a Miguel Loureiro en Catapult')
            console.log('   Buscando atletas similares...\n')

            // Buscar nombres similares
            const similar = athletes.filter((a: any) =>
                a.first_name?.toLowerCase().includes('miguel') ||
                a.last_name?.toLowerCase().includes('loureiro') ||
                a.last_name?.toLowerCase().includes('loure')
            )

            if (similar.length > 0) {
                console.log('🔍 Atletas con nombres similares:')
                similar.forEach((a: any) => {
                    console.log(`   - ID: ${a.id}`)
                    console.log(`     Nombre: ${a.first_name} ${a.last_name}`)
                    console.log(`     Email: ${a.email || 'N/A'}`)
                    console.log(`     Activo: ${a.is_active ? 'Sí' : 'No'}\n`)
                })
            }
        } else {
            console.log(`✅ Miguel Loureiro encontrado en Catapult (${miguelInCatapult.length} coincidencias):\n`)
            miguelInCatapult.forEach((a: any) => {
                const isCorrectId = a.id === miguel.external_id
                console.log(`   ${isCorrectId ? '✅' : '❌'} ID: ${a.id}`)
                console.log(`     Nombre: ${a.first_name} ${a.last_name}`)
                console.log(`     Email: ${a.email || 'N/A'}`)
                console.log(`     Activo: ${a.is_active ? 'Sí' : 'No'}`)
                console.log(`     ${isCorrectId ? '👉 ESTE ES EL ID ACTUAL EN EL MAPEO' : '⚠️  ID DIFERENTE AL MAPEADO'}\n`)
            })

            // Verificar si el ID mapeado existe
            const mappedAthlete = athletes.find((a: any) => a.id === miguel.external_id)

            if (!mappedAthlete) {
                console.log('❌ PROBLEMA ENCONTRADO:')
                console.log(`   El ID mapeado (${miguel.external_id}) NO EXISTE en Catapult`)
                console.log('   Debes actualizar el mapeo con el ID correcto\n')
            } else if (!mappedAthlete.is_active) {
                console.log('⚠️  ADVERTENCIA:')
                console.log('   El atleta existe pero está INACTIVO en Catapult')
                console.log('   Esto podría impedir la sincronización de datos\n')
            }
        }

        // 4. Verificar datos recientes en external_load para comparar
        console.log('📊 Comparando con otros jugadores...\n')
        const { data: otherPlayers } = await supabase
            .from('external_load')
            .select('player_id, date')
            .neq('player_id', miguel.player_id)
            .order('date', { ascending: false })
            .limit(5)

        if (otherPlayers && otherPlayers.length > 0) {
            console.log('✅ Otros jugadores SÍ tienen datos recientes:')
            const latestDate = otherPlayers[0].date
            console.log(`   Última fecha sincronizada: ${latestDate}\n`)

            // Verificar si Miguel tiene datos para esa fecha
            const { data: miguelData } = await supabase
                .from('external_load')
                .select('*')
                .eq('player_id', miguel.player_id)
                .eq('date', latestDate)

            if (!miguelData || miguelData.length === 0) {
                console.log(`❌ Miguel NO tiene datos para ${latestDate}`)
                console.log('   Confirma que el external_id es correcto\n')
            }
        }

    } catch (error: any) {
        console.error('❌ Error:', error.message)
    }
}

verifyMiguelId()
