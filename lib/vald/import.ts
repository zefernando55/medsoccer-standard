'use server'

import { createClient } from '@supabase/supabase-js'

export interface VALDImportResult {
    success: boolean;
    count: number;
    errors: string[];
}

export interface VALDTest {
    player_id: string;
    test_date: string;
    test_time: string;
    device: string;
    movement: string;
    test_type: string;
    organization_id: string;
    is_aggregated: boolean;
    updated_at: string;
    left_value?: number;
    right_value?: number;
    left_avg?: number;
    right_avg?: number;
    imbalance_pct?: number;
    max_value?: number;
    mean_value?: number;
    body_region?: string;
    position?: string;
    l_reps?: number;
    r_reps?: number;
    l_time_to_peak?: number;
    r_time_to_peak?: number;
    l_max_rom?: number;
    r_max_rom?: number;
    l_avg_rom?: number;
    r_avg_rom?: number;
    rom_asymmetry?: number;
    bw_kg?: number;
    additional_load?: number;
    peak_landing_force?: number;
    peak_power_bm?: number;
    rsi_modified?: number;
    tags?: string;
    n_reps?: number;
    neutral_avg?: number;
    n_max_rom?: number;
    external_id?: string;
    raw_metrics: any;
}

export async function importVALDData(
    organizationId: string,
    data: any[],
    deviceType: 'Dynamo' | 'ForceDecks'
): Promise<VALDImportResult> {
    const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    const errors: string[] = []
    let count = 0

    // Helpers
    const normalize = (s: string) => s.toLowerCase().replace(/asymmetry/g, 'asym').replace(/asymetry/g, 'asym').replace(/[^a-z0-9]/g, '');

    const getVal = (row: any, ...patterns: string[]) => {
        const keys = Object.keys(row);
        for (const p of patterns) {
            const normP = normalize(p);
            const foundKey = keys.find(k => normalize(k) === normP);
            if (foundKey) {
                let rawVal = String(row[foundKey] || '0').trim();
                rawVal = rawVal.replace(',', '.').replace(/[^\d.-]/g, '');
                const val = parseFloat(rawVal);
                return isNaN(val) ? 0 : val;
            }
        }
        return 0;
    }

    const getRawStr = (row: any, ...patterns: string[]) => {
        const keys = Object.keys(row);
        const simpleNorm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
        for (const p of patterns) {
            const normP = simpleNorm(p);
            const foundKey = keys.find(k => simpleNorm(k) === normP);
            if (foundKey) return String(row[foundKey] || '').trim();
        }
        return '';
    }

    // 1. Obtener mapeos de jugadores
    const { data: mappings } = await supabase
        .from('player_external_mapping')
        .select('player_id, external_id, external_name')
        .eq('platform_name', 'vald')

    const { data: allPlayers } = await supabase
        .from('players')
        .select('id, name')
        .eq('organization_id', organizationId)

    const findPlayer = (extId: string, name: string) => {
        if (extId) {
            const m = mappings?.find(m => m.external_id?.toLowerCase() === extId.toLowerCase())
            if (m) return m.player_id
        }
        if (name) {
            const m = mappings?.find(m => m.external_name?.toLowerCase() === name.toLowerCase())
            if (m) return m.player_id
            const p = allPlayers?.find(p => p.name.toLowerCase() === name.toLowerCase())
            if (p) return p.id
        }
        return null
    }

    // 2. Procesar y Agrupar por Jugador + Fecha + Movimiento + Region + Tipo
    const groups: Record<string, any[]> = {}

    for (const row of data) {
        const extId = row.ExternalId || row['External Id'] || ''
        const name = row.Name || ''
        const playerId = findPlayer(extId, name)

        if (!playerId) {
            errors.push(`No se pudo encontrar al jugador: ${name}`)
            continue
        }

        const dateRaw = row.test_date || row.TestDate || row['Test Date'] || row.Date || row.assessment_date || ''
        let date = dateRaw.split('T')[0]
        if (date && (date.includes('/') || date.includes('.'))) {
            const sep = date.includes('/') ? '/' : '.';
            const parts = date.split(sep)
            if (parts[2]?.length === 4) date = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
            else if (parts[0]?.length === 4) date = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`
        }

        const movement = row.Movement || row['Test Type'] || 'General'
        const region = row['Body Region'] || row['BodyRegion'] || row.Region || ''
        const typeTag = getRawStr(row, 'Type', 'Tipo', 'Test Type')

        const key = `${playerId}|${date}|${movement}|${region}|${typeTag}`
        if (!groups[key]) groups[key] = []
        groups[key].push({ ...row, playerId, testDate: date })
    }

    const recordsToUpsert: VALDTest[] = []
    const datesToPurge: { playerId: string, date: string }[] = []

    for (const key in groups) {
        const dayTests = groups[key]
        const first = dayTests[0]
        const { playerId, testDate } = first

        // Unilateral detection
        const isUnilateral = dayTests.some(t =>
            getVal(t, 'L Max Force', 'Left Peak Force', 'L max Rom', 'Left Peak ROM') > 0 ||
            getVal(t, 'R Max Force', 'Right Peak Force', 'R max Rom', 'Right Peak ROM') > 0
        )

        // Value filters
        const forceValuesExist = dayTests.some(t => getVal(t, 'L Max Force', 'R Max Force', 'Peak Force', 'Left Peak Force', 'Right Peak Force') > 0)
        const romValuesExist = dayTests.some(t => getVal(t, 'L Max ROM', 'R Max ROM', 'Peak ROM', 'Left Peak ROM', 'Right Peak ROM') > 0)
        const jumpValuesExist = dayTests.some(t => getVal(t, 'Jump Height') > 0)

        if (!forceValuesExist && !romValuesExist && !jumpValuesExist) continue

        if (!datesToPurge.some(d => d.playerId === playerId && d.date === testDate)) {
            datesToPurge.push({ playerId, date: testDate })
        }

        const movement = first.Movement || first['Test Type'] || 'General'
        const device = first.Device ? first.Device.split('-')[0] : deviceType
        const csvType = getRawStr(first, 'Type', 'Tipo', 'Test Type').toLowerCase()

        const result: VALDTest = {
            player_id: playerId,
            test_date: testDate,
            test_time: first.Time || '00:00:00',
            device: device.charAt(0).toUpperCase() + device.slice(1).toLowerCase(),
            movement: movement,
            test_type: csvType.includes('rom') ? 'ROM' : (csvType.includes('strength') ? 'Strength' : (first.Type || (deviceType === 'ForceDecks' ? 'Jump' : 'Strength'))),
            organization_id: organizationId,
            is_aggregated: true,
            updated_at: new Date().toISOString(),
            raw_metrics: {},
            body_region: getRawStr(first, 'Body Region', 'Region')
        }

        if (isUnilateral) {
            const lMaxForces = dayTests.map(t => getVal(t, 'L Max Force', 'Left Peak Force'))
            const rMaxForces = dayTests.map(t => getVal(t, 'R Max Force', 'Right Peak Force'))
            const maxLForce = Math.max(...lMaxForces, 0)
            const maxRForce = Math.max(...rMaxForces, 0)

            const lAvgForces = dayTests.map(t => getVal(t, 'L Avg Force', 'Left Mean Force'))
            const rAvgForces = dayTests.map(t => getVal(t, 'R Avg Force', 'Right Mean Force'))
            const avgLForce = lAvgForces.length > 0 ? lAvgForces.reduce((a, b) => a + b, 0) / lAvgForces.length : 0
            const avgRForce = rAvgForces.length > 0 ? rAvgForces.reduce((a, b) => a + b, 0) / rAvgForces.length : 0

            const lMaxROMs = dayTests.map(t => getVal(t, 'L Max ROM', 'Left Peak ROM'))
            const rMaxROMs = dayTests.map(t => getVal(t, 'R Max ROM', 'Right Peak ROM'))
            const maxLROM = Math.max(...lMaxROMs, 0)
            const maxRROM = Math.max(...rMaxROMs, 0)

            const lAvgROMs = dayTests.map(t => getVal(t, 'L Avg ROM', 'Left Mean ROM'))
            const rAvgROMs = dayTests.map(t => getVal(t, 'R Avg ROM', 'Right Mean ROM'))
            const avgLROM = lAvgROMs.length > 0 ? lAvgROMs.reduce((a, b) => a + b, 0) / lAvgROMs.length : 0
            const avgRROM = rAvgROMs.length > 0 ? rAvgROMs.reduce((a, b) => a + b, 0) / rAvgROMs.length : 0

            const useROM = result.test_type === 'ROM' || (!forceValuesExist && romValuesExist)

            result.left_value = useROM ? maxLROM : maxLForce
            result.right_value = useROM ? maxRROM : maxRForce
            result.left_avg = useROM ? avgLROM : avgLForce
            result.right_avg = useROM ? avgRROM : avgRForce

            const csvImbalance = getVal(first, 'Force Asymmetry', 'ROM Asymmetry', 'Asymmetry')
            if (csvImbalance !== 0) result.imbalance_pct = Number(csvImbalance.toFixed(2))
            else if (result.left_value > 0 || result.right_value > 0) {
                const max = Math.max(result.left_value, result.right_value)
                const min = Math.min(result.left_value, result.right_value)
                result.imbalance_pct = Number((max > 0 ? ((max - min) / max) * 100 : 0).toFixed(2))
            } else result.imbalance_pct = 0

            result.max_value = Math.max(result.left_value, result.right_value)
            result.mean_value = (result.left_avg + result.right_avg) / 2

            // Prepare raw_metrics
            const playerName = allPlayers?.find(p => p.id === playerId)?.name || first.Name || 'Jugador'
            if (useROM) {
                result.raw_metrics = { 'jugador': playerName, 'fecha': testDate, 'movimiento': movement, 'Region': result.body_region, 'Tipo': 'ROM', 'L max Rom (º)': maxLROM, 'R max Rom (º)': maxRROM, 'L Avg Rom (º)': avgLROM, 'R Avg Rom (º)': avgRROM, 'ROM Asymmetry (%)': result.imbalance_pct }
            } else {
                result.raw_metrics = { 'jugador': playerName, 'fecha': testDate, 'movimiento': movement, 'Region': result.body_region, 'Tipo': 'Strength', 'L max Force (N)': maxLForce, 'R max Force (N)': maxRForce, 'L Avg Force (N)': avgLForce, 'R Avg Force (N)': avgRForce, 'Force Asymmetry (%)': result.imbalance_pct }
            }
        } else {
            // Bilateral
            const values = dayTests.map(t => getVal(t, 'Jump Height', 'Max Force', 'Peak Force', 'Max ROM', 'Peak ROM'))
            result.max_value = Math.max(...values, 0)
            result.mean_value = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0
            result.left_value = result.max_value
            result.right_value = result.max_value
            result.imbalance_pct = 0
        }

        result.external_id = `DMO_${playerId}_${testDate}_${movement}_${result.body_region}_${result.test_type}`.replace(/\s+/g, '_')
        recordsToUpsert.push(result)
    }

    if (recordsToUpsert.length > 0) {
        for (const purge of datesToPurge) {
            await supabase.from('vald_tests').delete().eq('player_id', purge.playerId).eq('test_date', purge.date).ilike('device', `%${deviceType}%`)
        }
        const { error } = await supabase.from('vald_tests').upsert(recordsToUpsert)
        if (error) errors.push(error.message)
        else count = recordsToUpsert.length
    }

    return { success: errors.length === 0, count, errors }
}
