'use client'

import { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import * as XLSX from 'xlsx'
import { UploadCloud, Shield, Check, AlertTriangle, ArrowRight, Save, Database, Activity, Gauge, X, FileSpreadsheet } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useI18n } from '@/lib/i18n/I18nContext'

interface ParsedRow {
    [key: string]: any
}

interface ImportBodyCompositionModalProps {
    isOpen: boolean
    onClose: () => void
    players: any[]
    onSuccess?: () => void
}

export default function ImportBodyCompositionModal({ isOpen, onClose, players: initialPlayers, onSuccess }: ImportBodyCompositionModalProps) {
    const { t } = useI18n()
    const [step, setStep] = useState(1) // 1: Upload, 2: Mapping, 3: Preview & Match
    const [file, setFile] = useState<File | null>(null)
    const [rawData, setRawData] = useState<ParsedRow[]>([])
    const [headers, setHeaders] = useState<string[]>([])
    const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({})
    const [loading, setLoading] = useState(false)
    const [playersMap, setPlayersMap] = useState<Record<string, string>>({}) // name_in_csv -> db_player_id
    const [dbPlayers, setDbPlayers] = useState<any[]>(initialPlayers || [])
    const [stats, setStats] = useState({ total: 0, errors: 0 })

    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()

    useEffect(() => {
        if (isOpen) {
            setStep(1)
            setFile(null)
            setRawData([])
            setPlayersMap({})
            if (!initialPlayers || initialPlayers.length === 0) {
                fetchPlayers()
            } else {
                setDbPlayers(initialPlayers)
            }
        }
    }, [isOpen, initialPlayers])

    const fetchPlayers = async () => {
        if (!organizationId) return
        const { data } = await supabase.from('players').select('id, name, number' as any).is('deleted_at', null).eq('organization_id', organizationId)
        if (data) setDbPlayers(data)
    }

    const onDrop = useCallback((acceptedFiles: File[]) => {
        const file = acceptedFiles[0]
        if (file) {
            setFile(file)
            parseFile(file)
        }
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: { 'text/csv': ['.csv'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
        maxFiles: 1
    })

    const parseFile = (file: File) => {
        const reader = new FileReader()
        reader.onload = (e) => {
            try {
                const data = e.target?.result
                const workbook = XLSX.read(data, { type: 'array' })
                const sheetName = workbook.SheetNames[0]
                const sheet = workbook.Sheets[sheetName]
                const parsedData = XLSX.utils.sheet_to_json<ParsedRow>(sheet)

                if (parsedData.length > 0) {
                    // Sanitize keys to prevent Prototype Pollution
                    const sanitizedData = parsedData.map(row => {
                        const entry: any = {}
                        Object.keys(row).forEach(k => {
                            if (k === '__proto__' || k === 'constructor' || k === 'prototype') return
                            entry[k] = row[k]
                        })
                        return entry
                    })
                    setRawData(sanitizedData)
                    
                    // Extract headers from the first sanitized row
                    const fileHeaders = Object.keys(sanitizedData[0])
                    setHeaders(fileHeaders)
                    
                    // Initial auto-mapping
                    const initialMapping: Record<string, string> = {}
                    const fieldsToMap = [
                        { id: 'player_name', synonyms: ['Name', 'Jugador', 'Player', 'Nombre', 'f_name', 'Full Name', 'Athlete'] },
                        { id: 'date', synonyms: ['Date', 'Fecha', 'assessment_date', 'b_date'] },
                        { id: 'weight', synonyms: ['peso', 'weight', 'b_weight', 'Masa Corporal'] },
                        { id: 'height', synonyms: ['altura', 'talla', 'height', 'estatura', 'b_height'] },
                        { id: 'tri', synonyms: ['tricipital', 'triceps', 'tri'] },
                        { id: 'sub', synonyms: ['subescapular', 'sub', 'subscapular'] },
                        { id: 'sup', synonyms: ['suprailiaco', 'suprailiaco pliegue', 'sup', 'suprailiac'] },
                        { id: 'abd', synonyms: ['abdominal', 'abdomen', 'abd'] },
                        { id: 'thi', synonyms: ['muslo anterior', 'muslo', 'thigh', 'thi'] },
                        { id: 'calf', synonyms: ['pierna media', 'pierna medial', 'pantorrilla', 'calf'] },
                        { id: 'iliac', synonyms: ['cresta iliaca', 'cresta', 'iliac crested', 'iliac'] },
                        { id: 'humerus', synonyms: ['biepicondileo de humero', 'humero', 'humerus'] },
                        { id: 'wrist', synonyms: ['biestiloideo de muñeca', 'muñeca', 'wrist'] },
                        { id: 'femur', synonyms: ['bicondileo de femur', 'femur', 'femur diameter'] },
                        { id: 'arm_rel', synonyms: ['brazo relajado', 'brazo relax', 'arm relaxed'] },
                        { id: 'arm_flex', synonyms: ['brazo contraido', 'brazo flex', 'arm flexed'] },
                        { id: 'thigh_perim', synonyms: ['muslo derecho', 'muslo perimetro', 'thigh perimeter'] },
                        { id: 'calf_perim', synonyms: ['pierna', 'pierna perimetro', 'calf perimeter'] }
                    ]

                    fieldsToMap.forEach(field => {
                        const match = fileHeaders.find(h => 
                            field.synonyms.some(s => h.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "") === s.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))
                        )
                        if (match) initialMapping[field.id] = match
                    })

                    setFieldMapping(initialMapping)
                    setStep(2)
                } else {
                    alert(t('common.no_data' as any))
                }
            } catch (err: any) {
                alert(`${t('common.error' as any)}: ${err.message}`)
            }
        }
        reader.readAsArrayBuffer(file)
    }

    const getRowValue = (row: ParsedRow, keys: string[]) => {
        const normalize = (s: string) =>
            (s || '').toString().toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

        const rowKeys = Object.keys(row);
        for (const k of keys) {
            const normalizedK = normalize(k);
            const match = rowKeys.find(rk => normalize(rk) === normalizedK);
            if (match !== undefined) return row[match];
        }
        return null;
    }

    const getRowName = (row: ParsedRow) => {
        const mappedKey = fieldMapping['player_name']
        return mappedKey ? row[mappedKey] : null
    }

    const autoMatchPlayers = (data: ParsedRow[]) => {
        const map: Record<string, string> = {}
        const uniqueNames = Array.from(new Set(data.map(getRowName).filter(Boolean))) as string[]

        let matched = 0
        uniqueNames.forEach(name => {
            const nameStr = String(name).toLowerCase().trim()
            // Try Direct Name matching in DB
            const playerMatch = dbPlayers.find(p =>
                p.name.toLowerCase() === nameStr ||
                p.name.toLowerCase().includes(nameStr) ||
                nameStr.includes(p.name.toLowerCase())
            )

            if (playerMatch) {
                map[name] = playerMatch.id
                matched++
            }
        })

        setPlayersMap(map)
        setStats({ total: data.length, errors: uniqueNames.length - matched })
    }

    const handleUpload = async () => {
        if (!organizationId) return
        setLoading(true)
        try {
            const payload = rawData.map(row => {
                const nameInCsv = getRowName(row)
                if (!nameInCsv) return null
                const playerId = playersMap[nameInCsv]

                if (!playerId) return null

                // Format Date
                const rawDate = row[fieldMapping['date']]
                let formattedDate = new Date().toISOString().split('T' as any)[0]

                if (rawDate) {
                    if (!isNaN(Number(rawDate)) && Number(rawDate) > 40000) {
                        // Excel serial date
                        formattedDate = new Date((Number(rawDate) - 25569) * 86400 * 1000).toISOString().split('T' as any)[0]
                    } else {
                        const d = new Date(rawDate)
                        if (!isNaN(d.getTime())) {
                            formattedDate = d.toISOString().split('T' as any)[0]
                        }
                    }
                }

                // 1. Data extraction
                const normalizeVal = (val: any) => parseFloat(String(val || 0).replace(',', '.'));
                const weight = normalizeVal(row[fieldMapping['weight']]);
                const height = normalizeVal(row[fieldMapping['height']]);
                const tri = normalizeVal(row[fieldMapping['tri']]);
                const sub = normalizeVal(row[fieldMapping['sub']]);
                const sup = normalizeVal(row[fieldMapping['sup']]);
                const abd = normalizeVal(row[fieldMapping['abd']]);
                const thi = normalizeVal(row[fieldMapping['thi']]);
                const calf = normalizeVal(row[fieldMapping['calf']]);
                const iliac = normalizeVal(row[fieldMapping['iliac']]);
                
                const humerus = normalizeVal(row[fieldMapping['humerus']]);
                const wrist = normalizeVal(row[fieldMapping['wrist']]);
                const femur = normalizeVal(row[fieldMapping['femur']]);
                const armRel = normalizeVal(row[fieldMapping['arm_rel']]);
                const armFlex = normalizeVal(row[fieldMapping['arm_flex']]);
                const thighPerim = normalizeVal(row[fieldMapping['thigh_perim']]);
                const calfPerim = normalizeVal(row[fieldMapping['calf_perim']]);

                // 2. Automated Calculations
                const hM = height / 100;
                const bmiValue = weight && hM ? weight / (hM * hM) : null;
                const piValue = weight && hM ? weight / (hM ** 3) : null;
                const sum6Val = tri + sub + sup + abd + thi + calf;
                const sum4 = tri + sub + sup + abd;

                // Fat % (Carter/Yuhasz and Faulkner)
                const fatPctCY = (sum6Val * 0.1051) + 2.585;
                const fatKgCY = weight * (fatPctCY / 100);
                const fatPctF = (sum4 * 0.153) + 5.783;
                const fatKgF = weight * (fatPctF / 100);

                // Bone & Residual
                const dHum = humerus / 100;
                const dFem = femur / 100;
                let boneKgVal = 0;
                if (dHum && dFem && hM) boneKgVal = 3.02 * Math.pow((hM * hM * dHum * dFem * 400), 0.712);
                const bonePctVal = weight ? (boneKgVal / weight) * 100 : 0;
                const resPctVal = 24.1;
                const resKgVal = weight * (resPctVal / 100);

                // Muscle
                const musKgCYVal = Math.max(0, weight - fatKgCY - boneKgVal - resKgVal);
                const musPctCYVal = weight ? (musKgCYVal / weight) * 100 : 0;
                const musKgFVal = Math.max(0, weight - fatKgF - boneKgVal - resKgVal);
                const musPctFVal = weight ? (musKgFVal / weight) * 100 : 0;
                const leeMuscleKg = tri + sub + thi; // Formula simplified from NewAssessment

                // Targets (standard 10% fat)
                const targetPct = 10;
                const targetWeight = weight && fatKgCY ? (weight - fatKgCY) / (1 - (targetPct / 100)) : weight;
                const kgToLose = Math.max(0, weight - targetWeight);
                const mmToLose = Math.max(0, sum6Val - 40);

                return {
                    player_id: playerId,
                    assessment_date: formattedDate,
                    weight: weight || null,
                    height: height || null,
                    race: getRowValue(row, ['race', 'raza', 'etnia']) || 'Caucásica',
                    bmi: bmiValue ? parseFloat(bmiValue.toFixed(2)) : null,
                    ponderal_index: piValue ? parseFloat(piValue.toFixed(2)) : null,

                    // Triple-fill skinfolds as requested
                    skinfold_triceps_1: tri || null, skinfold_triceps_2: tri || null, skinfold_triceps_3: tri || null, skinfold_triceps_mean: tri || null,
                    skinfold_subscapular_1: sub || null, skinfold_subscapular_2: sub || null, skinfold_subscapular_3: sub || null, skinfold_subscapular_mean: sub || null,
                    skinfold_suprailiac_1: sup || null, skinfold_suprailiac_2: sup || null, skinfold_suprailiac_3: sup || null, skinfold_suprailiac_mean: sup || null,
                    skinfold_abdominal_1: abd || null, skinfold_abdominal_2: abd || null, skinfold_abdominal_3: abd || null, skinfold_abdominal_mean: abd || null,
                    skinfold_thigh_anterior_1: thi || null, skinfold_thigh_anterior_2: thi || null, skinfold_thigh_anterior_3: thi || null, skinfold_thigh_anterior_mean: thi || null,
                    skinfold_medial_calf_1: calf || null, skinfold_medial_calf_2: calf || null, skinfold_medial_calf_3: calf || null, skinfold_medial_calf_mean: calf || null,
                    skinfold_iliac_crest_1: iliac || null, skinfold_iliac_crest_2: iliac || null, skinfold_iliac_crest_3: iliac || null, skinfold_iliac_crest_mean: iliac || null,

                    skinfold_sum: parseFloat(sum6Val.toFixed(2)) || null,
                    diam_humerus: humerus || null,
                    diam_wrist: wrist || null,
                    diam_femur: femur || null,
                    perim_arm_relaxed: armRel || null,
                    perim_arm_flexed: armFlex || null,
                    perim_calf: calfPerim || null,
                    perim_thigh_right: thighPerim || null,

                    // Auto-calculated Metrics
                    carter_fat_percent: parseFloat(fatPctCY.toFixed(2)) || null,
                    carter_fat_kg: parseFloat(fatKgCY.toFixed(2)) || null,
                    carter_muscle_percent: parseFloat(musPctCYVal.toFixed(2)) || null,
                    carter_muscle_kg: parseFloat(musKgCYVal.toFixed(2)) || null,
                    carter_bone_percent: parseFloat(bonePctVal.toFixed(2)) || null,
                    carter_bone_kg: parseFloat(boneKgVal.toFixed(2)) || null,
                    carter_residual_percent: resPctVal,
                    carter_residual_kg: parseFloat(resKgVal.toFixed(2)) || null,

                    faulkner_fat_percent: parseFloat(fatPctF.toFixed(2)) || null,
                    faulkner_fat_kg: parseFloat(fatKgF.toFixed(2)) || null,
                    faulkner_muscle_percent: parseFloat(musPctFVal.toFixed(2)) || null,
                    faulkner_muscle_kg: parseFloat(musKgFVal.toFixed(2)) || null,

                    lee_muscle_kg: parseFloat(leeMuscleKg.toFixed(2)) || null,
                    kg_to_lose: parseFloat(kgToLose.toFixed(2)) || 0,
                    mm_to_lose: parseFloat(mmToLose.toFixed(2)) || 0,

                    notes: getRowValue(row, ['Notes', 'Notas', 'Observaciones']),
                    organization_id: organizationId
                }
            }).filter(Boolean) as any[]

            // Deduplicate payload to avoid "ON CONFLICT DO UPDATE command cannot affect row a second time"
            const deduplicatedMap = new Map();
            payload.forEach(item => {
                const key = `${item.player_id}_${item.assessment_date}`;
                deduplicatedMap.set(key, item);
            });
            const finalPayload = Array.from(deduplicatedMap.values());

            if (finalPayload.length === 0) throw new Error(t('common.no_data' as any))

            const { error } = await supabase.from('body_composition').upsert(finalPayload, {
                onConflict: 'player_id, assessment_date'
            })

            if (error) throw error

            alert(`${t('common.success' as any)}: ${payload.length} ${t('nutrition.body_composition_mod.players_count' as any)}`)
            if (onSuccess) onSuccess()
            onClose()
            router.refresh()
        } catch (error: any) {
            alert(`${t('common.error' as any)}: ${error.message}`)
        } finally {
            setLoading(false)
        }
    }

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-card w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-border animate-in zoom-in-95 duration-300">
                <div className="p-6 border-b border-border flex justify-between items-center bg-muted/30">
                    <h2 className="text-2xl font-black text-foreground flex items-center gap-3">
                        <FileSpreadsheet className="text-emerald-600" />
                        {t('nutrition.body_composition_mod.import_modal.title' as any)}
                    </h2>
                    <button onClick={onClose} className="p-2 hover:bg-muted rounded-full transition-colors">
                        <X size={24} className="text-muted-foreground" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-8">
                    {step === 1 ? (
                        <div
                            {...getRootProps()}
                            className={`
                                border-4 border-dashed rounded-[3rem] p-16 text-center cursor-pointer transition-all duration-300 h-full flex flex-col items-center justify-center
                                ${isDragActive ? 'border-emerald-500 bg-emerald-500/10 scale-[0.98]' : 'border-border hover:border-emerald-500/50 bg-muted/20 hover:bg-muted/40'}
                            `}
                        >
                            <input {...getInputProps()} />
                            <UploadCloud className="w-24 h-24 text-emerald-500 mx-auto mb-6 opacity-80" />
                            <h3 className="text-2xl font-black text-foreground mb-2">{t('nutrition.body_composition_mod.import_modal.drag_drop' as any)}</h3>
                            <p className="text-muted-foreground font-medium text-sm max-w-lg">
                                {t('nutrition.body_composition_mod.import_modal.auto_detect' as any)}
                            </p>
                        </div>
                    ) : step === 2 ? (
                        <div className="space-y-6 animate-in slide-in-from-right duration-300">
                            <div className="bg-primary/5 p-6 rounded-3xl border border-primary/10 mb-8">
                                <h3 className="text-lg font-black text-primary mb-2 flex items-center gap-2">
                                    <Gauge className="w-5 h-5" />
                                    Emparejar Columnas del Archivo
                                </h3>
                                <p className="text-xs font-medium text-muted-foreground">Selecciona qué columna de tu Excel corresponde a cada dato de Medsoccer. Hemos intentado detectar algunos automáticamente.</p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
                                {[
                                    { id: 'player_name', label: 'Nombre del Jugador *', group: 'info' },
                                    { id: 'date', label: 'Fecha de Valoración *', group: 'info' },
                                    { id: 'weight', label: 'Peso (kg)', group: 'basic' },
                                    { id: 'height', label: 'Altura (cm)', group: 'basic' },
                                    { id: 'tri', label: 'Pl. Tricipital', group: 'folds' },
                                    { id: 'sub', label: 'Pl. Subescapular', group: 'folds' },
                                    { id: 'sup', label: 'Pl. Supraespinoso', group: 'folds' },
                                    { id: 'abd', label: 'Pl. Abdominal', group: 'folds' },
                                    { id: 'thi', label: 'Pl. Muslo Anterior', group: 'folds' },
                                    { id: 'calf', label: 'Pl. Pierna Medial', group: 'folds' },
                                    { id: 'iliac', label: 'Pl. Cresta Ilíaca', group: 'folds' },
                                    { id: 'humerus', label: 'Diám. Húmero', group: 'diameters' },
                                    { id: 'wrist', label: 'Diám. Muñeca', group: 'diameters' },
                                    { id: 'femur', label: 'Diám. Fémur', group: 'diameters' },
                                    { id: 'arm_rel', label: 'Perím. Brazo Relax', group: 'perimeters' },
                                    { id: 'arm_flex', label: 'Perím. Brazo Flex', group: 'perimeters' },
                                    { id: 'thigh_perim', label: 'Perím. Muslo', group: 'perimeters' },
                                    { id: 'calf_perim', label: 'Perím. Pierna', group: 'perimeters' },
                                ].map((field) => (
                                    <div key={field.id} className="bg-card border border-border p-4 rounded-2xl flex flex-col gap-2 shadow-sm">
                                        <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">{field.label}</label>
                                        <select
                                            className={`
                                                w-full bg-muted border-none rounded-xl p-3 text-xs font-bold transition-all
                                                ${fieldMapping[field.id] ? 'ring-2 ring-emerald-500/20 text-foreground' : 'text-muted-foreground opacity-60'}
                                            `}
                                            value={fieldMapping[field.id] || ''}
                                            onChange={(e) => setFieldMapping({ ...fieldMapping, [field.id]: e.target.value })}
                                        >
                                            <option value="">-- Ignorar --</option>
                                            {headers.map((h) => (
                                                <option key={h} value={h}>{h}</option>
                                            ))}
                                        </select>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-8 animate-in slide-in-from-right duration-300">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="bg-muted/30 p-6 rounded-3xl border border-border">
                                    <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">{t('nutrition.body_composition_mod.import_modal.records_found' as any)}</p>
                                    <p className="text-3xl font-black text-foreground">{stats.total}</p>
                                </div>
                                <div className="bg-emerald-500/10 p-6 rounded-3xl border border-emerald-500/20">
                                    <p className="text-[10px] font-black uppercase text-emerald-600 mb-1">{t('nutrition.body_composition_mod.import_modal.identified_players' as any)}</p>
                                    <p className="text-3xl font-black text-emerald-600">{Object.keys(playersMap).length}</p>
                                </div>
                                <div className="bg-orange-500/10 p-6 rounded-3xl border border-orange-500/20">
                                    <p className="text-[10px] font-black uppercase text-orange-600 mb-1">{t('nutrition.body_composition_mod.import_modal.not_linked' as any)}</p>
                                    <p className="text-3xl font-black text-orange-600">{Array.from(new Set(rawData.map(getRowName).filter(Boolean))).length - Object.keys(playersMap).length}</p>
                                </div>
                            </div>

                            <div className="border border-border rounded-3xl overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left">
                                        <thead className="bg-muted text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                            <tr>
                                                <th className="p-4">{t('nutrition.body_composition_mod.import_modal.table.csv_name' as any)}</th>
                                                <th className="p-4">{t('nutrition.body_composition_mod.import_modal.table.db_player' as any)}</th>
                                                <th className="p-4 text-center">{t('nutrition.body_composition_mod.import_modal.table.date' as any)}</th>
                                                <th className="p-4 text-center">{t('nutrition.body_composition_mod.import_modal.table.weight' as any)}</th>
                                                <th className="p-4 text-center">{t('nutrition.body_composition_mod.import_modal.table.height' as any)}</th>
                                                <th className="p-4 text-center">{t('nutrition.body_composition_mod.import_modal.table.skinfolds' as any)}</th>
                                                <th className="p-4 text-center">{t('nutrition.body_composition_mod.import_modal.table.diameters' as any)}</th>
                                                <th className="p-4 text-center">{t('nutrition.body_composition_mod.import_modal.table.perimeters' as any)}</th>
                                                <th className="p-4 text-center">{t('nutrition.body_composition_mod.import_modal.table.sum' as any)}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/50">
                                            {Array.from(new Set(rawData.map(getRowName).filter(Boolean))).map((csvName, idx) => {
                                                const nameKey = String(csvName)
                                                const row = rawData.find(r => getRowName(r) === nameKey) || {}
                                                return (
                                                    <tr key={idx} className="hover:bg-muted/20">
                                                        <td className="p-4 font-bold text-sm">{nameKey}</td>
                                                        <td className="p-4">
                                                            <select
                                                                className="bg-muted border-none rounded-lg p-2 text-xs font-bold w-full max-w-[200px]"
                                                                value={playersMap[nameKey] || ''}
                                                                onChange={e => setPlayersMap({ ...playersMap, [nameKey]: e.target.value })}
                                                            >
                                                                <option value="">-- {t('common.select' as any)} --</option>
                                                                {dbPlayers.map(p => (
                                                                    <option key={p.id} value={p.id}>{p.name}</option>
                                                                ))}
                                                            </select>
                                                        </td>
                                                        <td className="p-4 text-center font-mono text-xs text-indigo-600 font-bold">
                                                            {(() => {
                                                                const rd = getRowValue(row, ['Date', 'Fecha', 'assessment_date', 'b_date'])
                                                                if (!rd) return '-';
                                                                if (!isNaN(Number(rd)) && Number(rd) > 40000) {
                                                                    return new Date((Number(rd) - 25569) * 86400 * 1000).toLocaleDateString();
                                                                }
                                                                const d = new Date(rd);
                                                                return isNaN(d.getTime()) ? String(rd) : d.toLocaleDateString();
                                                            })()}
                                                        </td>
                                                        <td className="p-4 text-center font-mono text-xs">{getRowValue(row, ['peso', 'weight']) || '-'}</td>
                                                        <td className="p-4 text-center font-mono text-xs">{getRowValue(row, ['altura', 'height']) || '-'}</td>
                                                        <td className="p-4 text-center font-mono text-[9px] text-emerald-600">
                                                            <div className="flex flex-col gap-0.5">
                                                                <span>Tri: {getRowValue(row, ['tricipital', 'triceps']) || '-'}</span>
                                                                <span>Sub: {getRowValue(row, ['subescapular']) || '-'}</span>
                                                                <span>Sup: {getRowValue(row, ['suprailiaco']) || '-'}</span>
                                                                <span>Abd: {getRowValue(row, ['abdominal']) || '-'}</span>
                                                                <span>Mus: {getRowValue(row, ['muslo anterior']) || '-'}</span>
                                                                <span>Pie: {getRowValue(row, ['pierna media', 'pierna medial', 'pliegue pierna', 'pantorrilla', 'calf']) || '-'}</span>
                                                                <span>Cre: {getRowValue(row, ['cresta iliaca']) || '-'}</span>
                                                            </div>
                                                        </td>
                                                        <td className="p-4 text-center font-mono text-[9px] text-indigo-600">
                                                            <div className="flex flex-col gap-0.5">
                                                                <span>Hum: {getRowValue(row, ['biepincondileo de humero', 'biepicondileo de humero', 'biepincondileo humero', 'biepicondileo humero', 'humero', 'humerus', 'diametro humero', 'biepicondilar humero']) || '-'}</span>
                                                                <span>Muñ: {getRowValue(row, ['biestiloideo de muñeca', 'biestiloideo muñeca', 'muñeca', 'wrist', 'biestiloideo', 'diametro muñeca']) || '-'}</span>
                                                                <span>Fém: {getRowValue(row, ['bicondileo de femur', 'bicondileo femur', 'femur', 'femur diameter', 'bicondilar femur', 'bicondilar de femur', 'diametro femur']) || '-'}</span>
                                                            </div>
                                                        </td>
                                                        <td className="p-4 text-center font-mono text-[9px] text-violet-600">
                                                            <div className="flex flex-col gap-0.5">
                                                                <span>B.Rel: {getRowValue(row, ['brazo relajado']) || '-'}</span>
                                                                <span>B.Con: {getRowValue(row, ['brazo contraido']) || '-'}</span>
                                                                <span>Pie: {getRowValue(row, ['pierna']) || '-'}</span>
                                                                <span>Mus.D: {getRowValue(row, ['muslo derecho']) || '-'}</span>
                                                            </div>
                                                        </td>
                                                        <td className="p-4 text-center font-mono text-xs font-black">
                                                            {parseFloat(String(getRowValue(row, ['Sum', 'Sumatoria']) || 0)) || (
                                                                (parseFloat(String(getRowValue(row, ['tricipital']) || 0)) +
                                                                    parseFloat(String(getRowValue(row, ['subescapular']) || 0)) +
                                                                    parseFloat(String(getRowValue(row, ['suprailiaco']) || 0)) +
                                                                    parseFloat(String(getRowValue(row, ['abdominal']) || 0)) +
                                                                    parseFloat(String(getRowValue(row, ['muslo anterior']) || 0)) +
                                                                    parseFloat(String(getRowValue(row, ['pierna media']) || 0))).toFixed(1)
                                                            )}
                                                        </td>
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-6 border-t border-border bg-muted/30 flex justify-between">
                    <button
                        onClick={() => {
                            if (step === 2) setStep(1)
                            else if (step === 3) setStep(2)
                            else onClose()
                        }}
                        className="px-6 py-3 rounded-2xl font-bold text-muted-foreground hover:bg-muted transition-colors"
                    >
                        {step > 1 ? t('common.back' as any) : t('common.cancel' as any)}
                    </button>
                    <div className="flex gap-3">
                        {step === 2 && (
                            <button
                                onClick={() => {
                                    autoMatchPlayers(rawData)
                                    setStep(3)
                                }}
                                disabled={!fieldMapping.player_name || !fieldMapping.date}
                                className="bg-primary text-white px-8 py-3 rounded-2xl font-black shadow-lg disabled:opacity-50 flex items-center gap-2"
                            >
                                Siguiente <ArrowRight size={18} />
                            </button>
                        )}
                        {step === 3 && (
                            <button
                                onClick={handleUpload}
                                disabled={loading || Object.keys(playersMap).length === 0}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-3 rounded-2xl font-black shadow-lg disabled:opacity-50 flex items-center gap-2"
                            >
                                {loading ? <Activity className="animate-spin" /> : <Save size={18} />}
                                {t('nutrition.body_composition_mod.import_modal.confirm_btn' as any)}
                            </button>
                        )}
                    </div>
                </div>
            </div >
        </div >
    )
}
