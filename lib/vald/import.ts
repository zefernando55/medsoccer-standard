'use server'

import { createClient } from '@supabase/supabase-js'
import * as XLSX from 'xlsx'
import Papa from 'papaparse'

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
    formData: FormData
): Promise<VALDImportResult> {
    try {
        const organizationId = formData.get('organizationId') as string
        const deviceType = formData.get('deviceType') as 'Dynamo' | 'ForceDecks'
        const file = formData.get('file') as File

        if (!organizationId || !file) {
            return { success: false, count: 0, errors: ['Faltan datos requeridos (orgId o archivo).'] }
        }

        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        // PRIORIDAD CRÍTICA: Service Role para saltar RLS
        if (!supabaseUrl || !supabaseServiceKey) {
            console.error('[VALD IMPORT] ERROR: Faltan variables de entorno CRÍTICAS (SUPABASE_SERVICE_ROLE_KEY).');
            return {
                success: false,
                count: 0,
                errors: ['Error de permisos: El servidor no tiene configurada la clave de Service Role. Avisa al administrador.']
            }
        }

        const supabase = createClient(supabaseUrl, supabaseServiceKey)

        const errors: string[] = []
        let count = 0

        // Parse file on server
        let data: any[] = []
        const arrayBuffer = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)

        if (file.name.toLowerCase().endsWith('.csv')) {
            // Establecemos UTF-8 como estándar absoluto para evitar mojibake (GermÃ¡n)
            let text = buffer.toString('utf8');

            // Limpieza agresiva del BOM y posibles restos de codificación incorrecta
            text = text.replace(/^\uFEFF/, '').replace(/^ï»¿/, '');

            const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
            let headerIndex = -1;

            // Buscar la línea de encabezado de forma más precisa
            for (let i = 0; i < Math.min(lines.length, 20); i++) {
                const l = lines[i].toLowerCase();
                // VALD suele tener 'Name' y 'Date' o 'Test Type'
                if ((l.includes('name') || l.includes('nombre')) &&
                    (l.includes('date') || l.includes('fecha') || l.includes('test') || l.includes('trial'))) {
                    headerIndex = i;
                    break;
                }
            }

            // Si no encontramos cabecera clara, empezamos desde la 0
            const cleanTextLines = lines.slice(headerIndex === -1 ? 0 : headerIndex);

            // Limpiar comillas de la línea de cabeceras antes de pasar a PapaParse
            if (cleanTextLines.length > 0) {
                cleanTextLines[0] = cleanTextLines[0].replace(/["']/g, '');
            }

            const parsed = Papa.parse(cleanTextLines.join('\n'), {
                header: true,
                skipEmptyLines: true,
                transformHeader: (h) => h.trim().replace(/["']/g, '').replace(/ï»¿/g, '')
            })
            data = parsed.data
        } else {
            const workbook = XLSX.read(buffer, { type: 'buffer' })
            const firstSheetName = workbook.SheetNames[0];
            const firstSheet = workbook.Sheets[firstSheetName];
            data = XLSX.utils.sheet_to_json(firstSheet)
        }

        if (!data || data.length === 0) {
            return { success: false, count: 0, errors: ['El archivo está vacío o no se ha podido leer correctamente.'] }
        }

        // Helpers de normalización y extracción
        const normalize = (s: string) => s.toLowerCase()
            .replace(/asymmetry/g, 'asym')
            .replace(/asymetry/g, 'asym')
            .replace(/ï»¿/g, '') // Eliminar BOM
            .replace(/["']/g, '') // Eliminar comillas
            .replace(/[^a-z0-9]/g, '');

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
            for (const p of patterns) {
                const normP = normalize(p);
                const foundKey = keys.find(k => normalize(k) === normP);
                if (foundKey) return String(row[foundKey] || '').trim();
            }
            return '';
        }

        // 1. Obtener mapeos y jugadores de toda la DB (flexibilidad total)
        const [{ data: mappings }, { data: allPlayers }] = await Promise.all([
            supabase.from('player_external_mapping').select('*').eq('platform_name', 'vald'),
            supabase.from('players').select('id, name, organization_id')
        ]);

        // LOG para depuración
        console.log(`[VALD IMPORT] Procesando ${data.length} filas. Total jugadores en DB: ${allPlayers?.length}`);
        console.log(`[VALD IMPORT] Germán en DB:`, allPlayers?.find(p => p.name.includes('German')));

        const normalizeName = (s: string) =>
            String(s || '')
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9\s]/g, ' ') // Reemplazar basura por espacios
                .replace(/\s+/g, ' ')         // Unificar espacios
                .trim();

        const findOptimalPlayer = (row: any) => {
            const extId = getRawStr(row, 'ExternalId', 'External Id', 'ProfileId', 'Profile Id');
            let name = getRawStr(row, 'Name', 'Nombre', 'Jugador');

            if (!name) {
                const firstName = getRawStr(row, 'First Name', 'FirstName');
                const lastName = getRawStr(row, 'Last Name', 'LastName');
                name = `${firstName} ${lastName}`.trim();
            }

            if (extId) {
                const m = mappings?.find(m => m.external_id?.toLowerCase() === String(extId).toLowerCase())
                if (m) return { playerId: m.player_id, name };
            }

            if (name) {
                const normSearchName = normalizeName(name);
                const searchWords = normSearchName.split(' ').filter(w => w.length >= 3);

                // 1. Exacto en mapeos
                const m = mappings?.find(m => normalizeName(m.external_name || '') === normSearchName)
                if (m) return { playerId: m.player_id, name: m.external_name || name };

                // 2. Exacto en jugadores
                const pExact = allPlayers?.find(p => normalizeName(p.name) === normSearchName)
                if (pExact) return { playerId: pExact.id, name: pExact.name };

                // 3. Parcial (ej: "German" en "German Parreño")
                if (searchWords.length > 0) {
                    const pPartial = allPlayers?.find(p => {
                        const pNorm = normalizeName(p.name);
                        return searchWords.every(word => pNorm.includes(word));
                    });
                    if (pPartial) return { playerId: pPartial.id, name: pPartial.name };
                }
            }
            return { playerId: null, name };
        }

        if (!allPlayers || allPlayers.length === 0) {
            console.error('[VALD IMPORT] Lista de jugadores vacía. Verifica SUPABASE_SERVICE_ROLE_KEY.');
            return {
                success: false,
                count: 0,
                errors: ['Error: No se han encontrado jugadores. Verifica que la variable SUPABASE_SERVICE_ROLE_KEY esté configurada en Vercel.']
            }
        }

        // 2. Procesar
        const groups: Record<string, any[]> = {}
        for (const row of data) {
            const { playerId, name } = findOptimalPlayer(row);
            if (!playerId) {
                const errorMsg = `No encontrado: ${name || 'Jugador desconocido'}`;
                if (!errors.includes(errorMsg)) errors.push(errorMsg);
                continue;
            }

            const dateRaw = row.test_date || row.TestDate || row['Test Date'] || row.Date || row.assessment_date || row['Trial Date'] || row['Assessment Date'] || '';
            if (!dateRaw) {
                // Si no hay fecha en esta fila, seguimos
                continue;
            }

            let dateStr = String(dateRaw).split('T')[0].trim();
            if (dateStr.includes('/') || dateStr.includes('.')) {
                const sep = dateStr.includes('/') ? '/' : '.';
                const parts = dateStr.split(sep);
                if (parts[2]?.length === 4) dateStr = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                else if (parts[0]?.length === 4) dateStr = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
            } else if (dateStr.includes(' ')) {
                dateStr = dateStr.split(' ')[0];
            }

            if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
                const numDate = parseFloat(dateStr);
                if (!isNaN(numDate) && numDate > 40000) {
                    const excelDate = new Date((numDate - 25569) * 86400 * 1000);
                    dateStr = excelDate.toISOString().split('T')[0];
                } else continue;
            }

            const movement = getRawStr(row, 'Movement', 'Test Type', 'Test', 'Movimiento') || 'General';
            const region = getRawStr(row, 'Body Region', 'BodyRegion', 'Region', 'Zona') || '';
            const typeTag = getRawStr(row, 'Type', 'Tipo', 'Test Type');

            const key = `${playerId}|${dateStr}|${movement}|${region}|${typeTag}`;
            if (!groups[key]) groups[key] = [];
            groups[key].push({ ...row, playerId, testDate: dateStr, movement, region, typeTag });
        }

        const recordsToUpsert: VALDTest[] = []
        const datesToPurge: { playerId: string, date: string }[] = []

        for (const key in groups) {
            const dayTests = groups[key]
            const first = dayTests[0]
            const { playerId, testDate, movement, region } = first

            const forceValuesExist = dayTests.some(t => getVal(t, 'L Max Force', 'R Max Force', 'Peak Force', 'Left Peak Force', 'Right Peak Force', 'Max Force', 'Force', 'Peak Landing Force') > 0)
            const romValuesExist = dayTests.some(t => getVal(t, 'L Max ROM', 'R Max ROM', 'Peak ROM', 'Left Peak ROM', 'Right Peak ROM', 'Max ROM', 'ROM') > 0)
            const jumpValuesExist = dayTests.some(t => getVal(t, 'Jump Height', 'JumpHeight', 'Jump Height (Imp-Mom) [cm]') > 0)

            if (!forceValuesExist && !romValuesExist && !jumpValuesExist) continue
            if (!datesToPurge.some(d => d.playerId === playerId && d.date === testDate)) {
                datesToPurge.push({ playerId, date: testDate })
            }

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
                body_region: region
            }

            const isUnilateral = dayTests.some(t => getVal(t, 'L Max Force', 'Left Peak Force', 'L max Rom', 'Left Peak ROM') > 0 || getVal(t, 'R Max Force', 'Right Peak Force', 'R max Rom', 'Right Peak ROM') > 0)

            if (isUnilateral) {
                const lMax = Math.max(...dayTests.map(t => getVal(t, 'L Max Force', 'Left Peak Force', 'L Max ROM', 'Left Peak ROM')), 0)
                const rMax = Math.max(...dayTests.map(t => getVal(t, 'R Max Force', 'Right Peak Force', 'R Max ROM', 'Right Peak ROM')), 0)
                const lAvg = dayTests.reduce((acc, t) => acc + getVal(t, 'L Avg Force', 'Left Mean Force', 'L Avg ROM', 'Left Mean ROM'), 0) / dayTests.length
                const rAvg = dayTests.reduce((acc, t) => acc + getVal(t, 'R Avg Force', 'Right Mean Force', 'R Avg ROM', 'Right Mean ROM'), 0) / dayTests.length

                result.left_value = lMax; result.right_value = rMax;
                result.left_avg = lAvg; result.right_avg = rAvg;

                const csvImbalance = getVal(first, 'Force Asymmetry', 'ROM Asymmetry', 'Asymmetry')
                if (csvImbalance !== 0) result.imbalance_pct = Number(csvImbalance.toFixed(2))
                else if (lMax > 0 || rMax > 0) {
                    const max = Math.max(lMax, rMax); const min = Math.min(lMax, rMax)
                    result.imbalance_pct = Number((max > 0 ? ((max - min) / max) * 100 : 0).toFixed(2))
                } else result.imbalance_pct = 0

                result.max_value = Math.max(lMax, rMax); result.mean_value = (lAvg + rAvg) / 2
                result.raw_metrics = { 'jugador': first.Name || 'Player', 'fecha': testDate, 'movimiento': movement, 'Region': region, 'Type': result.test_type, 'left': lMax, 'right': rMax, 'imbalance': result.imbalance_pct }
            } else {
                const vals = dayTests.map(t => getVal(t, 'Jump Height', 'JumpHeight', 'Jump Height (Imp-Mom) [cm]', 'Max Force', 'Peak Force', 'Peak Landing Force', 'Max ROM', 'Peak ROM'))
                result.max_value = Math.max(...vals, 0)
                result.mean_value = vals.reduce((a, b) => a + b, 0) / vals.length
                result.left_value = result.max_value; result.right_value = result.max_value; result.imbalance_pct = 0
            }

            result.external_id = `DMO_${playerId}_${testDate}_${movement}_${region}_${result.test_type}`.replace(/\s+/g, '_')
            recordsToUpsert.push(result)
        }

        if (recordsToUpsert.length > 0) {
            for (const purge of datesToPurge) {
                await supabase.from('vald_tests').delete().eq('player_id', purge.playerId).eq('test_date', purge.date).ilike('device', `%${deviceType}%`)
            }
            const { error: upsertError } = await supabase.from('vald_tests').upsert(recordsToUpsert)
            if (upsertError) throw new Error(`Error en Upsert: ${upsertError.message}`);
            count = recordsToUpsert.length
        } else if (data.length > 0) {
            // Si no hay registros pero el archivo tenía datos, es un problema de cabeceras o de filtrado
            const sampleHeaders = Object.keys(data[0] || {}).join(', ');
            errors.push(`No se encontraron datos válidos (Fuerza/ROM/Salto). Cabeceras detectadas: ${sampleHeaders.substring(0, 100)}...`);
        }

        return { success: count > 0, count, errors: errors.slice(0, 15) }
    } catch (e: any) {
        console.error('VALD Import CRITICAL ERROR:', e);
        // Retornar error serializable para evitar el fallo de Server Actions en producción
        return {
            success: false,
            count: 0,
            errors: [`Error en el servidor: ${e.message || 'Error desconocido'}`]
        }
    }
}
