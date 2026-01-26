
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import * as fs from 'fs'
import * as path from 'path'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

/**
 * Script para importar datos de Catapult desde un archivo CSV exportado manualmente
 * 
 * INSTRUCCIONES:
 * 1. En la plataforma web de Catapult, exporta los datos de las sesiones a CSV
 * 2. Guarda el archivo como 'catapult_export.csv' en la carpeta scripts/
 * 3. Ejecuta este script: npx tsx scripts/import_catapult_manual.ts
 * 
 * FORMATO ESPERADO DEL CSV:
 * Athlete Name, Date, Session, Total Distance, Max Speed, Player Load
 * 
 * EJEMPLO:
 * Sergio Escudero,2026-01-24,S 137,4500,28.5,450
 * Arnau Comas,2026-01-24,S 137,5200,29.1,520
 */

interface CatapultCSVRow {
    athleteName: string
    date: string
    session: string
    totalDistance: number
    maxSpeed: number
    playerLoad: number
}

async function importManualCSV() {
    try {
        console.log('📥 Importación Manual de Catapult desde CSV\n')

        // 1. Verificar que existe el archivo
        const csvPath = path.join(__dirname, 'catapult_export.csv')
        if (!fs.existsSync(csvPath)) {
            console.log('❌ No se encontró el archivo catapult_export.csv')
            console.log('📝 Por favor:')
            console.log('   1. Exporta los datos desde la plataforma web de Catapult')
            console.log('   2. Guarda el archivo como: scripts/catapult_export.csv')
            console.log('   3. Vuelve a ejecutar este script\n')
            console.log('💡 Formato esperado del CSV:')
            console.log('   Athlete Name,Date,Session,Total Distance,Max Speed,Player Load')
            console.log('   Sergio Escudero,2026-01-24,S 137,4500,28.5,450')
            return
        }

        // 2. Leer el archivo CSV
        const csvContent = fs.readFileSync(csvPath, 'utf-8')
        const lines = csvContent.split('\n').filter(line => line.trim())

        if (lines.length < 2) {
            console.log('❌ El archivo CSV está vacío o solo tiene encabezados')
            return
        }

        console.log(`✅ Archivo CSV encontrado con ${lines.length - 1} filas de datos\n`)

        // 3. Obtener mapeo de jugadores
        const { data: mappings } = await supabase
            .from('player_external_mapping')
            .select('player_id, external_name')
            .eq('platform_name', 'catapult')

        const nameToPlayerId = new Map(mappings?.map(m => [
            m.external_name?.toLowerCase().trim(),
            m.player_id
        ]))

        console.log(`✅ ${mappings?.length} jugadores mapeados\n`)

        // 4. Procesar cada línea (saltando el encabezado)
        const records = []
        let skipped = 0

        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim()
            if (!line) continue

            const parts = line.split(',').map(p => p.trim())

            if (parts.length < 6) {
                console.log(`⚠️  Línea ${i + 1} tiene formato incorrecto, saltando...`)
                skipped++
                continue
            }

            const [athleteName, date, session, totalDistance, maxSpeed, playerLoad] = parts

            // Buscar el player_id
            const playerId = nameToPlayerId.get(athleteName.toLowerCase())

            if (!playerId) {
                console.log(`⚠️  Jugador no encontrado: ${athleteName}`)
                skipped++
                continue
            }

            records.push({
                player_id: playerId,
                date: date,
                session_type: session.toLowerCase().includes('partido') ||
                    session.toLowerCase().includes('vs') ? 'match' : 'training',
                total_distance: parseFloat(totalDistance) || 0,
                max_speed: parseFloat(maxSpeed) || 0,
                player_load: parseFloat(playerLoad) || 0,
                total_distance_min: 0,
                updated_at: new Date().toISOString()
            })
        }

        console.log(`📊 Procesadas ${records.length} filas válidas`)
        if (skipped > 0) {
            console.log(`⚠️  ${skipped} filas saltadas\n`)
        }

        // 5. Insertar en la base de datos
        if (records.length > 0) {
            console.log('💾 Guardando en la base de datos...')

            const { error } = await supabase
                .from('external_load')
                .upsert(records, {
                    onConflict: 'player_id, date, session_type'
                })

            if (error) {
                console.log('❌ Error al guardar:', error.message)
            } else {
                console.log(`✅ ${records.length} registros guardados correctamente\n`)

                // Mostrar resumen por jugador
                const byPlayer = new Map<string, number>()
                records.forEach(r => {
                    byPlayer.set(r.player_id, (byPlayer.get(r.player_id) || 0) + 1)
                })

                console.log('📊 Resumen por jugador:')
                for (const [playerId, count] of byPlayer) {
                    const mapping = mappings?.find(m => m.player_id === playerId)
                    console.log(`   ${mapping?.external_name}: ${count} sesiones`)
                }
            }
        } else {
            console.log('⚠️  No hay registros válidos para importar')
        }

        console.log('\n✨ Importación completada')

    } catch (e: any) {
        console.error('❌ Error:', e.message)
    }
}

// Si se ejecuta directamente
if (require.main === module) {
    importManualCSV()
}

export { importManualCSV }
