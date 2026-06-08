/**
 * map_statsports_dunkerque.ts
 * 
 * Mapea SOLO los jugadores de la organización USL Dunkerque
 * hacia sus equivalentes en STATSports Pro Series API.
 * 
 * NO toca Catapult ni ninguna otra integración.
 * 
 * Uso: npx ts-node scripts/map_statsports_dunkerque.ts
 */

import * as dotenv from 'dotenv'
import { createClient } from '@supabase/supabase-js'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const DUNKERQUE_ORG_ID = '65b1ce0c-1901-47d1-bb2a-1b0b3c01c985'
const API_KEY = '1e3c6f15-5efc-4f2f-6f13-08deab7bc2ed'
const BASE_URL = 'https://statsportsproseries.com/thirdpartyapi/api/thirdPartyData'

function normalize(str: string): string {
    return str
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
}

async function main() {
    console.log('🔗 Mapeando jugadores USL Dunkerque → STATSports\n')
    console.log('(Catapult y otras integraciones NO se modifican)\n')

    // 1. Jugadores de Dunkerque en Medsoccer Pro
    const { data: dunkerquePlayers, error } = await supabase
        .from('players')
        .select('id, name, position')
        .eq('organization_id', DUNKERQUE_ORG_ID)

    if (error || !dunkerquePlayers || dunkerquePlayers.length === 0) {
        console.error('❌ No se encontraron jugadores de Dunkerque:', error?.message)
        return
    }

    console.log(`✅ ${dunkerquePlayers.length} jugadores de Dunkerque en la app:`)
    dunkerquePlayers.forEach(p => console.log(`   - "${p.name}" | id: ${p.id}`))

    // 2. Jugadores STATSports (de una sesión reciente)
    const res = await fetch(`${BASE_URL}/getPlayerDetails`, {
        method: 'POST',
        headers: { 'X-Api-Key': API_KEY, 'api-version': '7', 'Content-Type': 'application/json' },
        body: JSON.stringify({ thirdPartyApiId: API_KEY, sessionDate: '2026-05-07' })
    })
    const statsportsPlayers = await res.json() as any[]
    console.log(`\n✅ ${statsportsPlayers.length} jugadores en STATSports API`)

    // 3. Mapeo nombre a nombre
    // Medsoccer Pro usa formato: "APELLIDO Nombre" (ej: "BARDELI Enzo")
    // STATSports usa: firstName="Enzo", lastName="BARDELI"
    const mappings: any[] = []
    const unmatched: string[] = []

    for (const dp of dunkerquePlayers) {
        const internalName = dp.name || ''
        // Intentar extraer apellido y nombre del formato "APELLIDO Nombre"
        const parts = internalName.split(' ')
        const possibleLastName = normalize(parts[0] || '')
        const possibleFirstName = normalize(parts.slice(1).join(' ') || '')

        let matched: any = null

        for (const sp of statsportsPlayers) {
            const spLast = normalize(sp.lastName || '')
            const spFirst = normalize(sp.firstName || '')
            const spDisplay = normalize(sp.displayName || '')

            // Coincidencia: apellido interno = apellido STATSports
            if (possibleLastName && spLast === possibleLastName) {
                matched = sp
                break
            }
            // Alternativa: nombre completo invertido
            if (normalize(internalName) === normalize(`${sp.firstName} ${sp.lastName}`)) {
                matched = sp
                break
            }
            // Alternativa: display name
            if (possibleLastName && spDisplay === possibleLastName) {
                matched = sp
                break
            }
        }

        if (matched) {
            mappings.push({
                player_id: dp.id,
                platform_name: 'statsports',
                // external_id: usamos "apellido_nombre" en minúsculas como clave única en STATSports
                external_id: `${normalize(matched.lastName)}_${normalize(matched.firstName)}`,
                external_name: `${matched.firstName} ${matched.lastName}`,
            })
            console.log(`\n   ✅ MAPEADO: "${dp.name}"`)
            console.log(`      ↳ STATSports: "${matched.firstName} ${matched.lastName}" (${matched.activeSquadName})`)
            console.log(`      ↳ external_id: "${normalize(matched.lastName)}_${normalize(matched.firstName)}"`)
        } else {
            unmatched.push(dp.name)
            console.log(`\n   ❌ SIN MATCH: "${dp.name}"`)
        }
    }

    // 4. Verificar si ya existen mapeos para estos jugadores
    if (mappings.length > 0) {
        const { data: existing } = await supabase
            .from('player_external_mapping')
            .select('player_id, external_name')
            .eq('platform_name', 'statsports')
            .in('player_id', mappings.map(m => m.player_id))

        const existingIds = new Set(existing?.map(e => e.player_id) || [])
        const toInsert = mappings.filter(m => !existingIds.has(m.player_id))
        const toUpdate = mappings.filter(m => existingIds.has(m.player_id))

        // Insertar nuevos
        if (toInsert.length > 0) {
            const { error: insertErr } = await supabase
                .from('player_external_mapping')
                .insert(toInsert)

            if (insertErr) console.error('\n❌ Error insertando:', insertErr.message)
            else console.log(`\n✅ ${toInsert.length} nuevos mapeos insertados`)
        }

        // Actualizar existentes
        for (const m of toUpdate) {
            const { error: updateErr } = await supabase
                .from('player_external_mapping')
                .update({ external_id: m.external_id, external_name: m.external_name })
                .eq('player_id', m.player_id)
                .eq('platform_name', 'statsports')

            if (updateErr) console.error(`❌ Error actualizando ${m.external_name}:`, updateErr.message)
            else console.log(`✅ Actualizado: ${m.external_name}`)
        }
    }

    // 5. Actualizar la config de STATSports para que tenga el organization_id de Dunkerque
    const { error: configErr } = await supabase
        .from('integrations_config')
        .update({ organization_id: DUNKERQUE_ORG_ID })
        .eq('platform', 'statsports')
        .is('organization_id', null) // solo si no tiene org asignada

    if (!configErr) {
        console.log(`\n✅ Config STATSports vinculada a organización Dunkerque`)
    }

    // 6. Resumen final
    console.log('\n' + '='.repeat(55))
    console.log('📊 RESUMEN MAPEO DUNKERQUE')
    console.log(`   ✅ Mapeados: ${mappings.length} / ${dunkerquePlayers.length}`)
    if (unmatched.length > 0) {
        console.log(`   ❌ Sin match: ${unmatched.join(', ')}`)
    }
    console.log('\n📌 PRÓXIMO PASO:')
    console.log('   npx ts-node scripts/sync_statsports.ts')
    console.log('='.repeat(55))
}

main().catch(console.error)
