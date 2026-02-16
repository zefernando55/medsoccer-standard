import { createClient } from '@supabase/supabase-js'
import { getVALDToken } from './auth'

/**
 * Funciones de ayuda para extraer métricas de diferentes fuentes de VALD.
 */
function extractFromMetricsArray(metrics: any[], namePattern: string): number | null {
    if (!Array.isArray(metrics)) return null;
    const lowerPattern = namePattern.toLowerCase();
    const found = metrics.find(m => {
        const name = (m.name || m.MetricName || m.definition?.name || '').toLowerCase();
        return name.includes(lowerPattern);
    });
    const val = found ? Number(found.value || found.Value || found.val) : null;
    return (val !== null && !isNaN(val)) ? val : null;
}

export async function runVALDSync(organizationId: string, days: number = 365): Promise<any> {
    console.log(`[VALD Service] 🚀 INICIANDO SINCRONIZACIÓN PROFUNDA (v2019q3/v2022q2)`)

    const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: config, error: configError } = await supabase
        .from('integrations_config')
        .select('*')
        .eq('platform', 'vald')
        .eq('organization_id', organizationId)
        .single()

    if (configError || !config) throw new Error('Configuración de VALD no encontrada.')
    const { client_id, client_secret, tenant_id } = config.credentials
    const prefix = config.credentials.region === 'us' ? 'use' : config.credentials.region === 'au' ? 'aue' : 'euw'

    const accessToken = await getVALDToken(client_id, client_secret)
    const headers = { 'Authorization': `Bearer ${accessToken}`, 'Accept': 'application/json' }

    const { data: mappings } = await supabase
        .from('player_external_mapping')
        .select('*')
        .eq('platform_name', 'vald')

    if (!mappings || mappings.length === 0) return { count: 0, message: 'No hay jugadores mapeados.' }

    let totalSaved = 0
    const summary: any = { ForceFrame: 0, ForceDecks: 0, Dynamo: 0 }

    // Ventana de búsqueda: 365 días para recuperar histórico
    const dateTo = new Date().toISOString().split('T')[0]
    const dateFrom = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    const modifiedFrom = `${dateFrom}T00:00:00.000Z`

    for (const mapping of mappings) {
        const athleteId = mapping.external_id
        if (!athleteId) continue

        // 1. FORCEFRAME (Se mantiene versión funcional /tests/v2)
        try {
            const ffUrl = `https://prd-${prefix}-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${athleteId}&modifiedFromUtc=${modifiedFrom}`
            const ffRes = await fetch(ffUrl, { headers })
            if (ffRes.ok) {
                const ffData = await ffRes.json()
                const tests = ffData.tests || (Array.isArray(ffData) ? ffData : [])
                const records = tests.map((t: any) => {
                    const left = t.outerLeftMaxForce || t.innerLeftMaxForce || 0
                    const right = t.outerRightMaxForce || t.innerRightMaxForce || 0
                    const tDate = t.testDateUtc || t.recordedDateUtc
                    return {
                        player_id: mapping.player_id,
                        test_date: tDate.split('T')[0],
                        test_time: tDate.split('T')[1]?.split('.')[0] || '00:00:00',
                        device: 'ForceFrame',
                        test_type: 'Strength',
                        movement: t.testTypeName || t.movement || 'General',
                        left_value: Number(left.toFixed(2)),
                        right_value: Number(right.toFixed(2)),
                        imbalance_pct: Number((Math.abs(((left - right) / Math.max(left, right || 1)) * 100)).toFixed(2)),
                        organization_id: organizationId,
                        raw_metrics: t,
                        external_id: t.testId || (mapping.player_id + tDate),
                        updated_at: new Date().toISOString()
                    }
                })
                if (records.length > 0) {
                    await supabase.from('vald_tests').upsert(records, { onConflict: 'external_id' })
                    summary.ForceFrame += records.length
                    totalSaved += records.length
                }
            }
        } catch (e) { }

        // 2. FORCEDECKS (v2019q3 con descarga de Trials para métricas)
        try {
            const fdUrl = `https://prd-${prefix}-api-extforcedecks.valdperformance.com/v2019q3/teams/${tenant_id}/tests?profileId=${athleteId}&modifiedFrom=${modifiedFrom}`
            const fdRes = await fetch(fdUrl, { headers })
            if (fdRes.ok) {
                const fdData = await fdRes.json()
                const tests = fdData.items || []
                for (const t of tests) {
                    let left = 0, right = 0, imbalance = 0, type = 'Strength'
                    let trials: any[] = []

                    // Para cada test, bajamos los trials (donde están los resultados reales)
                    try {
                        const trialUrl = `https://prd-${prefix}-api-extforcedecks.valdperformance.com${t.links.Trials}`
                        const trialRes = await fetch(trialUrl, { headers })
                        if (trialRes.ok) {
                            const trialData = await trialRes.json()
                            trials = Array.isArray(trialData) ? trialData : (trialData.items || [])
                        }
                    } catch (err) {
                        console.error(`[VALD] Error bajando trials para test ${t.id}:`, err)
                    }

                    if (trials.length > 0) {
                        const mainTrial = trials[0]
                        const moveLower = (t.testType || '').toLowerCase()
                        if (moveLower.includes('jump') ||
                            moveLower.includes('cmj') ||
                            moveLower.includes('sj') ||
                            moveLower.includes('abalakov') ||
                            moveLower.includes('hop')) {
                            type = 'Jump'
                            let h = extractFromMetricsArray(mainTrial.results, 'Jump Height (Flight Time)')
                                || extractFromMetricsArray(mainTrial.results, 'Jump Height (Imp-Mom)')
                                || extractFromMetricsArray(mainTrial.results, 'Jump Height');

                            if (h === null && Array.isArray(mainTrial.results)) {
                                const fallback = mainTrial.results.find((r: any) =>
                                    (r.definition?.name || '').toLowerCase().includes('jump height')
                                );
                                if (fallback) h = Number(fallback.value);
                            }
                            if (h !== null) {
                                if (h < 5) h *= 100;
                                h = Math.round(h * 10) / 10;
                                left = h; right = h;
                            }
                        } else {
                            left = extractFromMetricsArray(mainTrial.results, 'Max Force (L)') || 0
                            right = extractFromMetricsArray(mainTrial.results, 'Max Force (R)') || 0
                            imbalance = extractFromMetricsArray(mainTrial.results, 'Asymmetry') || 0
                        }
                    }

                    const tDate = t.recordedUTC || t.recordedDateUtc
                    await supabase.from('vald_tests').upsert({
                        player_id: mapping.player_id,
                        test_date: tDate.split('T')[0],
                        test_time: tDate.split('T')[1]?.split('.')[0] || '00:00:00',
                        device: 'ForceDecks',
                        test_type: type,
                        movement: t.testType || 'General',
                        left_value: Number(left.toFixed(2)),
                        right_value: Number(right.toFixed(2)),
                        imbalance_pct: Number(imbalance.toFixed(2)),
                        organization_id: organizationId,
                        raw_metrics: { ...t, trials },
                        external_id: t.id || (mapping.player_id + tDate),
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'external_id' })
                    summary.ForceDecks++
                    totalSaved++
                }
            }
        } catch (e) { }

        // 3. DYNAMO (v2022q2 con descarga de Detalle para métricas)
        try {
            const dyUrl = `https://prd-${prefix}-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests?profileId=${athleteId}&modifiedFromUtc=${modifiedFrom}`
            const dyRes = await fetch(dyUrl, { headers })
            if (dyRes.ok) {
                const dyData = await dyRes.json()
                const tests = dyData.items || []
                for (const t of tests) {
                    try {
                        const detailUrl = `https://prd-${prefix}-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests/${t.id}`
                        const detailRes = await fetch(detailUrl, { headers })
                        if (!detailRes.ok) continue

                        const detail = await detailRes.json()
                        let left = 0, right = 0, imbalance = 0, type = 'Strength'
                        const isROM = (t.testCategory || '').toLowerCase().includes('range');

                        if (isROM) {
                            type = 'ROM'
                            const leftSum = detail.repetitionTypeSummaries?.find((s: any) => s.laterality === 'LeftSide');
                            const rightSum = detail.repetitionTypeSummaries?.find((s: any) => s.laterality === 'RightSide');
                            const neutralSum = detail.repetitionTypeSummaries?.find((s: any) => s.laterality === 'Neutral');

                            left = leftSum?.maxRangeOfMotionDegrees || neutralSum?.maxRangeOfMotionDegrees || 0;
                            right = rightSum?.maxRangeOfMotionDegrees || left || 0;
                        } else {
                            const leftSum = detail.repetitionTypeSummaries?.find((s: any) => s.laterality === 'LeftSide');
                            const rightSum = detail.repetitionTypeSummaries?.find((s: any) => s.laterality === 'RightSide');
                            const neutralSum = detail.repetitionTypeSummaries?.find((s: any) => s.laterality === 'Neutral');

                            left = leftSum?.maxForceNewtons || neutralSum?.maxForceNewtons || 0;
                            right = rightSum?.maxForceNewtons || left || 0;
                        }

                        // Si después de buscar en summaries sigue siendo 0, intentamos el fallback tradicional (por si acaso)
                        if (left === 0 && right === 0 && detail.metrics) {
                            const pattern = isROM ? 'ROM' : 'Max Force';
                            left = extractFromMetricsArray(detail.metrics, `${pattern} (L)`) || extractFromMetricsArray(detail.metrics, pattern) || 0;
                            right = extractFromMetricsArray(detail.metrics, `${pattern} (R)`) || left;
                        }

                        imbalance = detail.asymmetries?.[0]?.valuePercentage || 0

                        const tDate = t.startTimeUTC || t.analysedDateUTC
                        await supabase.from('vald_tests').upsert({
                            player_id: mapping.player_id,
                            test_date: tDate.split('T')[0],
                            test_time: tDate.split('T')[1]?.split('.')[0] || '00:00:00',
                            device: 'Dynamo',
                            test_type: type,
                            movement: t.movement || 'General',
                            left_value: Number(left.toFixed(2)),
                            right_value: Number(right.toFixed(2)),
                            imbalance_pct: Number(imbalance.toFixed(2)),
                            organization_id: organizationId,
                            raw_metrics: detail,
                            external_id: t.id || (mapping.player_id + tDate),
                            updated_at: new Date().toISOString()
                        }, { onConflict: 'external_id' })
                        summary.Dynamo++
                        totalSaved++
                    } catch (err) {
                        console.error(`[VALD] Error procesando detalle de Dynamo para test ${t.id}:`, err)
                    }
                }
            }
        } catch (e) { }
    }

    await supabase.from('integrations_config')
        .update({ last_sync_at: new Date().toISOString() })
        .eq('platform', 'vald')
        .eq('organization_id', organizationId)

    return {
        count: totalSaved,
        summary,
        message: `Sincronización profunda completada (${totalSaved} registros).`
    }
}
