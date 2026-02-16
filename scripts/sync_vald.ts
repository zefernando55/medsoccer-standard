
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncVald() {
    try {
        console.log('🚀 Iniciando Sincronización Optimizada de VALD...')

        // 1. Configuración
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'vald')
            .single()

        if (!config || !config.credentials) {
            console.error('Configuración de VALD no encontrada')
            return
        }

        const { client_id, client_secret, tenant_id } = config.credentials

        // 2. Autenticación
        const authUrl = `https://security.valdperformance.com/connect/token`
        const authResponse = await fetch(authUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'client_credentials',
                client_id: client_id,
                client_secret: client_secret
            })
        })

        const authData = await authResponse.json()
        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

        // 3. Mapeos
        const { data: mappings } = await supabase.from('player_external_mapping').select('*').eq('platform_name', 'vald')
        const mappingByExtId = new Map(mappings?.map(m => [m.external_id, m.player_id]))

        if (!mappings || mappings.length === 0) {
            console.log('⚠️ No hay jugadores mapeados para VALD. Ejecuta primero auto_map_vald.ts')
            return
        }

        console.log(`📊 Jugadores mapeados: ${mappings.length}`)
        let totalSaved = 0

        // 4. Sincronización por Ventanas Temporales para Evitar Límite de 50
        const now = new Date()
        // Ventanas de 3 meses para ser eficientes pero no pasarnos del límite de 50 por ventana
        const dates = [
            '2024-01-01', '2024-04-01', '2024-07-01', '2024-10-01',
            '2025-01-01', '2025-04-01', '2025-07-01', '2025-10-01',
            '2026-01-01'
        ]

        for (const startDate of dates) {
            if (new Date(startDate) > now) continue
            console.log(`\n📅 Sincronizando desde: ${startDate}...`)

            const systems = [
                { name: 'ForceFrame', url: `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${startDate}T00:00:00Z&pageSize=1000` },
                { name: 'ForceDecks', url: `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&modifiedFromUtc=${startDate}T00:00:00Z&pageSize=1000` }
            ]

            for (const system of systems) {
                try {
                    const res = await fetch(system.url, { headers })
                    if (res.ok) {
                        const data = await res.json()
                        const tests = data.tests || data.data || (Array.isArray(data) ? data : [])

                        const testsToSave = tests.map((test: any) => {
                            const extId = test.profileId || test.athleteId || test.profile_id
                            const playerId = mappingByExtId.get(extId)
                            if (!playerId) return null

                            let left = 0, right = 0, imbalance = 0, type = 'Strength', movement = '', device = system.name

                            if (system.name === 'ForceFrame') {
                                left = test.outerLeftMaxForce || test.innerLeftMaxForce || 0
                                right = test.outerRightMaxForce || test.innerRightMaxForce || 0
                                imbalance = Math.abs(((left - right) / Math.max(left, right || 1)) * 100)
                                movement = test.testTypeName
                            } else if (system.name === 'ForceDecks') {
                                left = test.leftMaxForce || 0
                                right = test.rightMaxForce || 0
                                imbalance = test.asymmetry || 0
                                movement = test.testTypeName || test.testType
                            }

                            const testDate = (test.testDateUtc || test.test_date || test.date || test.recordedDateUtc)
                            if (!testDate) return null

                            return {
                                player_id: playerId,
                                test_date: testDate.split('T')[0],
                                test_time: testDate.split('T')[1]?.split('.')[0] || '00:00:00',
                                device: device,
                                test_type: type,
                                movement: movement || 'General',
                                position: test.testPositionName || test.position || '',
                                direction: test.direction || '',
                                left_value: left,
                                right_value: right,
                                imbalance_pct: imbalance,
                                raw_metrics: test,
                                organization_id: config.organization_id,
                                updated_at: new Date().toISOString()
                            }
                        }).filter(Boolean)

                        if (testsToSave.length > 0) {
                            console.log(`   ✅ ${system.name}: Guardando ${testsToSave.length} tests`)
                            for (const record of testsToSave) {
                                const { error } = await supabase.from('vald_tests').upsert(record, {
                                    onConflict: 'player_id, test_date, test_type, device'
                                })
                                if (!error) totalSaved++
                            }
                        }
                    }
                } catch (e: any) {
                    console.error(`   ❌ Error en ${system.name}:`, e.message)
                }
            }
        }

        console.log(`\n✨ Sincronización Finalizada. Total registros actualizados: ${totalSaved}`)
    } catch (error: any) {
        console.error('❌ Error Crítico:', error.message)
    }
}

syncVald()
