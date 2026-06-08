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

export async function runVALDSync(organizationId: string, days: number = 2000, externalSupabase?: any): Promise<any> {
    console.log(`[VALD Service] 🚀 INICIANDO SINCRONIZACIÓN`)

    let supabase = externalSupabase

    if (!supabase) {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
        const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

        if (!supabaseUrl || !supabaseKey) {
            throw new Error('Configuración de Supabase incompleta (URL o Key faltante).')
        }
        supabase = createClient(supabaseUrl, supabaseKey)
    }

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

    // Ventana de búsqueda: calculada dinámicamente según el parámetro 'days'
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - days)
    const modifiedFrom = cutoffDate.toISOString()
    console.log(`[VALD Service] Rango de búsqueda: desde ${modifiedFrom} (últimos ${days} días)`)

    for (const mapping of mappings) {
        const athleteId = mapping.external_id
        if (!athleteId) continue

        // 1. FORCEFRAME (v2)
        try {
            const ffUrl = `https://prd-${prefix}-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${athleteId}&modifiedFromUtc=${modifiedFrom}&limit=200`
            const ffRes = await fetch(ffUrl, { headers })
            if (ffRes.ok) {
                const ffData = await ffRes.json()
                const tests = ffData.items || ffData.tests || (Array.isArray(ffData) ? ffData : [])
                const records = tests
                    .map((t: any) => {
                        const left = t.outerLeftMaxForce || t.innerLeftMaxForce || 0
                        const right = t.outerRightMaxForce || t.innerRightMaxForce || 0
                        const tDate = t.testDateUtc || t.recordedDateUtc

                        // Skip if both are 0
                        if (left === 0 && right === 0) return null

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
                    .filter((r: any) => r !== null)
                if (records.length > 0) {
                    await supabase.from('vald_tests').upsert(records, { onConflict: 'external_id' })
                    summary.ForceFrame += records.length
                    totalSaved += records.length
                }
            }
        } catch (e) { }

        // 2. FORCEDECKS (v2019q3)
        try {
            const fdUrl = `https://prd-${prefix}-api-extforcedecks.valdperformance.com/tests?TenantId=${tenant_id}&profileId=${athleteId}&modifiedFromUtc=${modifiedFrom}&pageSize=200`
            const fdRes = await fetch(fdUrl, { headers })
            if (fdRes.ok) {
                const fdData = await fdRes.json()
                const tests = fdData.tests || fdData.items || []
                for (const t of tests) {
                    let left = 0, right = 0, imbalance = 0, type = 'Strength'
                    let trials: any[] = []

                    // Para cada test, bajamos los trials (donde están los resultados reales)
                    try {
                        const trialUrl = `https://prd-${prefix}-api-extforcedecks.valdperformance.com/v2019q3/teams/${tenant_id}/tests/${t.testId}/trials?pageSize=50`
                        const trialRes = await fetch(trialUrl, { headers })
                        if (trialRes.ok) {
                            const trialData = await trialRes.json()
                            trials = Array.isArray(trialData) ? trialData : (trialData.items || [])
                        }
                    } catch (err) {
                        // console.error(`[VALD] Error bajando trials para test ${t.testId}:`, err)
                    }

                    const moveLower = (t.testType || '').toLowerCase()
                    const isJump = moveLower.includes('jump') ||
                        moveLower.includes('cmj') ||
                        moveLower.includes('sj') ||
                        moveLower.includes('abalakov') ||
                        moveLower.includes('hop') ||
                        moveLower.includes('sldj') ||
                        moveLower.includes('dj') ||
                        moveLower.includes('drop') ||
                        moveLower.includes('single') ||
                        moveLower.includes('land');

                    if (isJump) {
                        type = 'Jump'
                        if (trials.length > 0) {
                            const mainTrial = trials[0]
                            // Buscamos salto en cm de forma agresiva
                            let h = extractFromMetricsArray(mainTrial.results, 'Jump Height (Flight Time)')
                                || extractFromMetricsArray(mainTrial.results, 'Jump Height (Imp-Mom)')
                                || extractFromMetricsArray(mainTrial.results, 'Jump Height')
                                || extractFromMetricsArray(mainTrial.results, 'Max Jump Height');

                            // Para SLDJ, a veces las métricas están lateralizadas en el nombre
                            const hL = extractFromMetricsArray(mainTrial.results, 'Jump Height (L)')
                                || extractFromMetricsArray(mainTrial.results, 'Jump Height (Flight Time) (L)');
                            const hR = extractFromMetricsArray(mainTrial.results, 'Jump Height (R)')
                                || extractFromMetricsArray(mainTrial.results, 'Jump Height (Flight Time) (R)');

                            if (h === null && Array.isArray(mainTrial.results)) {
                                const fallback = mainTrial.results.find((r: any) =>
                                    (r.definition?.name || '').toLowerCase().includes('jump height')
                                );
                                if (fallback) h = Number(fallback.value);
                            }

                            if (hL || hR) {
                                let valL = hL || 0;
                                let valR = hR || 0;
                                if (valL > 0 && valL < 5) valL *= 100;
                                if (valR > 0 && valR < 5) valR *= 100;

                                left = Math.round(valL * 10) / 10;
                                right = Math.round(valR * 10) / 10;
                                if (valL > 0 && valR > 0) imbalance = Math.abs(((valL - valR) / Math.max(valL, valR)) * 100);
                                else imbalance = 0;
                            } else if (h !== null) {
                                if (h < 5) h *= 100;
                                h = Math.round(h * 10) / 10;
                                left = h; right = h;
                            }
                        }
                    } else if (trials.length > 0) {
                        const mainTrial = trials[0]
                        left = extractFromMetricsArray(mainTrial.results, 'Max Force (L)') || 0
                        right = extractFromMetricsArray(mainTrial.results, 'Max Force (R)') || 0
                        imbalance = extractFromMetricsArray(mainTrial.results, 'Asymmetry') || 0
                    }

                    const tDate = t.recordedUTC || t.recordedDateUtc || t.analysedDateUtc

                    if (left > 0 || right > 0) {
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
                            external_id: t.testId || (mapping.player_id + tDate),
                            updated_at: new Date().toISOString()
                        }, { onConflict: 'external_id' })
                        summary.ForceDecks++
                        totalSaved++
                    }
                }
            }
        } catch (e) { }

        // 3. DYNAMO (v2022q2)
        try {
            const dyUrl = `https://prd-${prefix}-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests?athleteId=${athleteId}&modifiedFromUtc=${modifiedFrom}&pageSize=200`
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
                        const categoryLower = (t.testCategory || '').toLowerCase();
                        const moveLower = (t.movement || '').toLowerCase();

                        // REGLA CRÍTICA: Si es Flexión o Extensión, SIEMPRE es Strength (Fuerza) en Newtons.
                        const isForceMove = moveLower.includes('flexi') || moveLower.includes('exten') || moveLower.includes('strength') || moveLower.includes('force');
                        const isROM = (categoryLower.includes('range') || categoryLower.includes('mobility')) && !isForceMove;

                        type = isROM ? 'ROM' : 'Strength';

                        // Intentamos extraer de varias posibles estructuras de VALD Dynamo (v2022q2+)
                        const reps = detail.repetitionTypeSummaries || detail.repetitionSummaries || detail.reps || detail.repetitions || [];
                        const leftSum = reps.find((s: any) => s.laterality === 'LeftSide' || s.Laterality === 'LeftSide' || s.side === 'Left');
                        const rightSum = reps.find((s: any) => s.laterality === 'RightSide' || s.Laterality === 'RightSide' || s.side === 'Right');
                        const neutralSum = reps.find((s: any) => s.laterality === 'Neutral' || s.Laterality === 'Neutral' || s.side === 'Neutral');

                        if (isROM) {
                            left = Math.max(leftSum?.maxRangeOfMotionDegrees || leftSum?.MaxRangeOfMotionDegrees || leftSum?.rom || 0);
                            right = Math.max(rightSum?.maxRangeOfMotionDegrees || rightSum?.MaxRangeOfMotionDegrees || rightSum?.rom || 0);
                            if (neutralSum && left === 0 && right === 0) {
                                left = Math.max(neutralSum.maxRangeOfMotionDegrees || neutralSum.rom || 0);
                                right = left;
                            }
                        } else {
                            left = Math.max(leftSum?.maxForceNewtons || leftSum?.MaxForceNewtons || leftSum?.force || 0);
                            right = Math.max(rightSum?.maxForceNewtons || rightSum?.MaxForceNewtons || rightSum?.force || 0);
                            if (neutralSum && left === 0 && right === 0) {
                                left = Math.max(neutralSum.maxForceNewtons || neutralSum.force || 0);
                                right = left;
                            }
                        }

                        // Fallback final a metrics generales si seguimos en 0
                        if (left === 0 && right === 0 && detail.metrics) {
                            const p = isROM ? 'ROM' : 'Max Force';
                            left = extractFromMetricsArray(detail.metrics, `${p} (L)`) || extractFromMetricsArray(detail.metrics, p) || 0;
                            right = extractFromMetricsArray(detail.metrics, `${p} (R)`) || 0;
                        }

                        imbalance = detail.asymmetries?.[0]?.valuePercentage || 0
                        const tDate = t.startTimeUTC || t.analysedDateUTC

                        if (left > 0 || right > 0) {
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
                        }
                    } catch (err) { }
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
