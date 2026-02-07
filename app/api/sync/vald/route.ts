import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST() {
    try {
        const supabase = await createClient()

        // 1. Obtener Credenciales
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'vald')
            .single()

        if (!config || !config.credentials) {
            return NextResponse.json({ error: 'VALD config not found' }, { status: 404 })
        }

        const { client_id, client_secret, tenant_id } = config.credentials

        // 2. Autenticación con VALD (Incluyendo scope externalapi sugerido)
        const authUrl = `https://security.valdperformance.com/connect/token`
        const authResponse = await fetch(authUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'client_credentials',
                client_id: client_id,
                client_secret: client_secret,
                scope: 'externalapi'
            })
        })

        const authData = await authResponse.json()
        if (!authData.access_token) throw new Error('Failed to get VALD token')

        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }
        const syncFrom = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() // Últimos 3 días

        // 3. Mapeos
        const { data: mappings } = await supabase.from('player_external_mapping').select('*').eq('platform_name', 'vald')
        const mappingMap = new Map(mappings?.map(m => [m.external_id, m.player_id]))

        let totalSaved = 0

        const systems = [
            { name: 'ForceFrame', url: `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${syncFrom}` },
            { name: 'ForceDecks', url: `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&modifiedFromUtc=${syncFrom}` }
        ]

        for (const system of systems) {
            try {
                const res = await fetch(system.url, { headers })
                if (res.ok) {
                    const data = await res.json()
                    const tests = data.tests || data.data || (Array.isArray(data) ? data : [])

                    const testsToSave = tests.map((test: any) => {
                        const extId = test.profileId || test.athleteId || test.profile_id
                        const playerId = mappingMap.get(extId)
                        if (!playerId) return null

                        let left = 0, right = 0, imbalance = 0, movement = test.testTypeName || test.testType || 'General'

                        if (system.name === 'ForceFrame') {
                            left = test.outerLeftMaxForce || test.innerLeftMaxForce || 0
                            right = test.outerRightMaxForce || test.innerRightMaxForce || 0
                            imbalance = Math.abs(((left - right) / Math.max(left, right || 1)) * 100)
                        } else {
                            left = test.leftMaxForce || 0
                            right = test.rightMaxForce || 0
                            imbalance = test.asymmetry || 0
                        }

                        const tDate = (test.testDateUtc || test.recordedDateUtc || test.date)
                        if (!tDate) return null

                        return {
                            player_id: playerId,
                            test_date: tDate.split('T')[0],
                            test_time: tDate.split('T')[1]?.split('.')[0] || '00:00:00',
                            device: system.name,
                            test_type: 'Strength',
                            movement: movement,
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
                        // Usar upsert si hay claves únicas, o insert si confías en duplicados (mejor upsert si pudimos crear el índice)
                        // Como no estamos seguros del índice, usaremos un loop de upsert individual o simplemente insert
                        for (const record of testsToSave) {
                            await supabase.from('vald_tests').upsert(record, {
                                onConflict: 'player_id, test_date, test_time, movement'
                            })
                            totalSaved++
                        }
                    }
                }
            } catch (e) { }
        }

        // 4. Actualizar fecha de sincronización
        await supabase.from('integrations_config').update({
            last_sync_at: new Date().toISOString()
        }).eq('platform', 'vald')

        return NextResponse.json({ success: true, saved: totalSaved })

    } catch (error: any) {
        console.error('Sync VALD Error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
