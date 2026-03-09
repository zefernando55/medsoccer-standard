
'use client'

import { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import * as XLSX from 'xlsx'
import { UploadCloud, FileSpreadsheet, Check, AlertTriangle, ArrowRight, Save, X, Activity } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import CatapultSyncManager from './CatapultSyncManager'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface ParsedRow {
    [key: string]: any
}

// Standard Metrics Mapping (Updated)
const METRICS_MAP = [
    { id: 'total_distance', label: 'Distancia Total (m)', keywords: ['total distance', 'distancia total', 'volumen', 'odometer', 'distancia'] },
    { id: 'total_distance_min', label: 'Distancia/min (m/min)', keywords: ['dist/min', 'distance/min', 'intensity', 'meterage per minute', 'm/min', 'meterage_per_minute'] },
    { id: 'max_speed', label: 'Max Vel (km/h)', keywords: ['max speed', 'vmax', 'top speed', 'vel max', 'velocity max', 'max_vel'] },
    { id: 'hsr_total', label: 'SAI (Suma Alta Intensidad >21)', keywords: ['sai', 'high speed total', 'hsr total', 'hsd total', 'hs distance', 'high_speed_distance'] },
    { id: 'hsr_21_24', label: 'HSR 21-24 km/h', keywords: ['21-24', 'z4', 'zone 4', 'hsr21-24', 'velocity_band4_total_distance'] },
    { id: 'hsr_24_28', label: 'HSR 24-28 km/h', keywords: ['24-28', 'z5', 'zone 5', 'sp24-28', 'velocity_band5_total_distance'] },
    { id: 'hsr_plus_28', label: 'HSR >28 km/h', keywords: ['>28', '28+', '+28', 'z6', 'sprint', 'velocity_band6_total_distance'] },
    { id: 'hsr_efforts', label: 'HSR Efforts (Count)', keywords: ['hsr efforts', 'esfuerzos hsr', 'hs effort', 'high_speed_efforts'] },
    { id: 'player_load', label: 'Player Load (Arb)', keywords: ['player load', 'load', 'carga', 'pl', 'total_player_load', 'average_player_load_session'] },
    { id: 'hmld', label: 'HMLD (m)', keywords: ['hmld', 'high metabolic', 'hmld_gen2'] },
    { id: 'explosive_efforts', label: 'Explosive Efforts', keywords: ['explosive', 'explosivos'] },
    { id: 'accelerations', label: 'Acc3 (Count)', keywords: ['acc3', 'acc >3', 'aceleraciones', 'accel', 'acceleration', 'band7plus'] },
    { id: 'decelerations', label: 'Dcc3 (Count)', keywords: ['dec3', 'dec >3', 'desaceleraciones', 'decel', 'deceleration', 'band2plus'] },
    { id: 'hr_max', label: 'HR Max (bpm)', keywords: ['hr max', 'fc max', 'heart rate max', 'maximum heart rate', 'max_heart_rate', 'fcmax', 'f.c. max'] },
    { id: 'hr_max_percent', label: 'HR Max %', keywords: ['%hr', '%fc', 'heart rate %', 'hr max %', 'heart_rate_max_percent', '% fc', 'fc max %', 'fcmax%'] },
    { id: 'red_zone', label: 'Red Zone (mins)', keywords: ['red zone', 'zona roja', 'red_zone', 'zona_roja'] },
    { id: 'running_imbalance', label: 'Running Imbalance (%)', keywords: ['imbalance', 'asimetria', 'desbalance', 'running_imbalance'] },
    { id: 'start_time', label: 'Hora Inicio (HH:MM:SS)', keywords: ['start time', 'hora inicio', 'hora', 'start'] },
]

const parseNumber = (val: any) => {
    if (val === undefined || val === null || val === '') return 0;
    if (typeof val === 'number') return val;
    // Replace comma with dot and discard letters or % signs
    const str = String(val).replace(',', '.').replace(/[^0-9.-]/g, '');
    const num = parseFloat(str);
    return isNaN(num) ? 0 : num;
}

export default function ImportGPSClient() {
    const [step, setStep] = useState(1) // 1: Upload, 2: Map, 3: Preview/Upload
    const [file, setFile] = useState<File | null>(null)
    const [rawData, setRawData] = useState<ParsedRow[]>([])
    const [headers, setHeaders] = useState<string[]>([])
    const [mapping, setMapping] = useState<Record<string, string>>({}) // metric_id -> csv_header
    const [loading, setLoading] = useState(false)
    const [uploadDate, setUploadDate] = useState(new Date().toISOString().split('T')[0])
    const [sessionType, setSessionType] = useState('training')
    const [playersMap, setPlayersMap] = useState<Record<string, string>>({}) // name_in_csv -> db_player_id
    const [dbPlayers, setDbPlayers] = useState<any[]>([])
    const { t } = useI18n()

    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()

    useEffect(() => {
        loadDbPlayers()
    }, [])

    // --- Step 1: File Drop ---
    const onDrop = useCallback((acceptedFiles: File[]) => {
        const file = acceptedFiles[0]
        if (file) {
            setFile(file)
            parseFile(file)
        }
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
            'text/csv': ['.csv'],
            'application/vnd.ms-excel': ['.xls']
        },
        maxFiles: 1
    })

    const parseFile = (file: File) => {
        const reader = new FileReader()
        reader.onload = (e) => {
            const data = e.target?.result
            const workbook = XLSX.read(data, { type: 'binary' })
            const sheetName = workbook.SheetNames[0]
            const sheet = workbook.Sheets[sheetName]
            const parsedData = XLSX.utils.sheet_to_json<ParsedRow>(sheet)

            if (parsedData.length > 0) {
                const head = Object.keys(parsedData[0])
                setHeaders(head)
                setRawData(parsedData)
                autoMapColumns(head)
                setStep(2)
            }
        }
        reader.readAsBinaryString(file)
    }

    const loadDbPlayers = async () => {
        const { data } = await supabase.from('players').select('id, name, number').is('deleted_at', null).eq('organization_id', organizationId)
        if (data) setDbPlayers(data)
    }

    // --- Step 2: Auto Map ---
    const autoMapColumns = (fileHeaders: string[]) => {
        const newMap: Record<string, string> = {}
        const lowerHeaders = fileHeaders.map(h => h.toLowerCase())

        METRICS_MAP.forEach(metric => {
            // Find best match based on keywords
            const matchIndex = lowerHeaders.findIndex(h =>
                metric.keywords.some(k => h.includes(k))
            )
            if (matchIndex !== -1) {
                newMap[metric.id] = fileHeaders[matchIndex]
            }
        })

        // Also try to find Player Name
        const nameKeywords = ['name', 'nombre', 'player', 'jugador', 'athlete']
        const nameIndex = lowerHeaders.findIndex(h => nameKeywords.some(k => h.includes(k)))
        if (nameIndex !== -1) {
            newMap['player_name'] = fileHeaders[nameIndex]
        }

        setMapping(newMap)
    }

    // --- Step 3: Player Matching ---
    const matchPlayers = () => {
        // Try to match CSV names to DB names automatically
        const map: Record<string, string> = {}
        const playerCol = mapping['player_name']

        rawData.forEach(row => {
            const csvName = row[playerCol]
            if (csvName && typeof csvName === 'string') {
                const dbP = dbPlayers.find(p =>
                    p.name.toLowerCase().includes(csvName.toLowerCase()) ||
                    csvName.toLowerCase().includes(p.name.toLowerCase())
                )
                if (dbP) map[csvName] = dbP.id
            }
        })
        setPlayersMap(map)
        setStep(3)
    }

    // --- Step 4: Upload ---
    const handleUpload = async () => {
        setLoading(true)
        try {
            const uniquePayloadMap: Record<string, any> = {}

            for (const row of rawData) {
                const csvName = row[mapping['player_name']]
                const playerId = playersMap[csvName]

                if (playerId) {
                    let hsrTotal = parseNumber(row[mapping['hsr_total']])
                    const hsr21 = parseNumber(row[mapping['hsr_21_24']])
                    const hsr24 = parseNumber(row[mapping['hsr_24_28']])
                    const hsr28 = parseNumber(row[mapping['hsr_plus_28']])

                    if (hsrTotal === 0 && (hsr21 > 0 || hsr24 > 0 || hsr28 > 0)) {
                        hsrTotal = hsr21 + hsr24 + hsr28
                    }

                    const startTime = row[mapping['start_time']] || '00:00:00'
                    // Use a composite key for deduplication to avoid "ON CONFLICT DO UPDATE cannot affect row a second time"
                    // while still allowing multiple sessions if they have different start times.
                    const key = `${playerId}_${uploadDate}_${startTime}`

                    uniquePayloadMap[key] = {
                        player_id: playerId,
                        date: uploadDate,
                        start_time: startTime,
                        session_type: sessionType,
                        // ... (rest of the fields as before)
                        total_distance: parseNumber(row[mapping['total_distance']]),
                        total_distance_min: parseNumber(row[mapping['total_distance_min']]),
                        max_speed: parseNumber(row[mapping['max_speed']]),
                        hsr_total: hsrTotal,
                        hsr_21_24: hsr21,
                        hsr_24_28: hsr24,
                        hsr_plus_28: hsr28,
                        hsr_efforts: parseNumber(row[mapping['hsr_efforts']]),
                        player_load: parseNumber(row[mapping['player_load']]),
                        hmld: parseNumber(row[mapping['hmld']]),
                        explosive_efforts: parseNumber(row[mapping['explosive_efforts']]),
                        accelerations: parseNumber(row[mapping['accelerations']]),
                        decelerations: parseNumber(row[mapping['decelerations']]),
                        hr_max: parseNumber(row[mapping['hr_max']]),
                        hr_max_percent: parseNumber(row[mapping['hr_max_percent']]),
                        red_zone: parseNumber(row[mapping['red_zone']]),
                        running_imbalance: parseNumber(row[mapping['running_imbalance']]),
                        organization_id: organizationId
                    }
                }
            }

            const payload = Object.values(uniquePayloadMap)
            if (payload.length === 0) throw new Error(t('sessions.no_linked_players'))

            const { error } = await supabase.from('external_load').upsert(payload, { onConflict: 'player_id, date, start_time' })
            if (error) throw error

            alert(`${t('common.import_completed')}: ${payload.length} ${t('common.records_saved')}.`)
            router.push('/players')

        } catch (error: any) {
            alert('Error al subir: ' + error.message)
        } finally {
            setLoading(false)
        }
    }


    return (
        <div className="p-8 max-w-6xl mx-auto space-y-8 animate-fade-in">
            <div className="flex items-center gap-4 mb-8">
                <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl text-primary dark:text-blue-400">
                    <UploadCloud className="w-8 h-8" />
                </div>
                <div>
                    <h1 className="text-3xl font-bold text-foreground">{t('sessions.import_external_load')}</h1>
                    <p className="text-muted-foreground">{t('sessions.sync_desc')}</p>
                </div>
            </div>

            {/* --- STEP 1: OPTIONS --- */}
            {step === 1 && (
                <>
                    <div className="animate-in slide-in-from-top-4 duration-500">
                        <CatapultSyncManager />
                    </div>

                    <div className="relative py-4">
                        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border"></span></div>
                        <div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-4 text-muted-foreground font-black tracking-widest">{t('sessions.or_manual_import')}</span></div>
                    </div>

                    <div
                        {...getRootProps()}
                        className={`
                            border-3 border-dashed rounded-[2rem] p-20 text-center cursor-pointer transition-all
                            ${isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 bg-card'}
                        `}
                    >
                        <input {...getInputProps()} />
                        <FileSpreadsheet className="w-16 h-16 text-muted-foreground mx-auto mb-6" />
                        <p className="text-xl font-bold text-foreground">{t('common.drag_file_here')}</p>
                        <p className="text-muted-foreground mt-2">{t('common.supported_formats')}</p>
                    </div>
                </>
            )}

            {/* --- STEP 2: MAPPING --- */}
            {step === 2 && (
                <div className="bg-card p-8 rounded-[2rem] shadow-sm border border-border">
                    <div className="flex items-center justify-between mb-8">
                        <h2 className="text-2xl font-black flex items-center gap-2 text-foreground">
                            <Save className="w-6 h-6 text-primary" />
                            {t('sessions.column_mapping')}
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div className="p-4 bg-muted/40 rounded-xl border border-border">
                            <label className="text-xs font-bold uppercase text-muted-foreground mb-2 block">{t('common.player_name')}</label>
                            <select
                                className="input w-full"
                                value={mapping['player_name'] || ''}
                                onChange={(e) => setMapping({ ...mapping, player_name: e.target.value })}
                            >
                                <option value="">-- {t('common.select_column')} --</option>
                                {headers.map(h => <option key={h} value={h}>{h}</option>)}
                            </select>
                        </div>

                        {METRICS_MAP.map(metric => (
                            <div key={metric.id} className="p-4 bg-card rounded-xl border border-border shadow-sm">
                                <label className="text-xs font-bold uppercase text-muted-foreground mb-2 block">{metric.label}</label>
                                <select
                                    className={`input w-full ${mapping[metric.id] ? 'border-emerald-500 bg-emerald-500/10' : 'border-border'}`}
                                    value={mapping[metric.id] || ''}
                                    onChange={(e) => setMapping({ ...mapping, [metric.id]: e.target.value })}
                                >
                                    <option value="">-- {t('common.ignore')} --</option>
                                    {headers.map(h => <option key={h} value={h}>{h}</option>)}
                                </select>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-end mt-12 gap-4">
                        <button onClick={() => setStep(1)} className="px-8 py-3 rounded-xl bg-muted text-muted-foreground font-bold hover:bg-muted/80">{t('common.back')}</button>
                        <button
                            onClick={matchPlayers}
                            disabled={!mapping['player_name']}
                            className="px-10 py-3 rounded-xl bg-primary text-primary-foreground font-black shadow-lg flex items-center gap-2 hover:scale-105 transition-all"
                        >
                            {t('common.continue')} <ArrowRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            {/* --- STEP 3: PREVIEW & CONFIRM --- */}
            {step === 3 && (
                <div className="space-y-6">
                    <div className="card bg-card p-6 shadow-sm border border-border flex flex-wrap gap-8 items-center justify-between rounded-[2rem]">
                        <div className="flex gap-8">
                            <div>
                                <label className="text-xs font-bold uppercase text-muted-foreground mb-2 block">{t('common.session_date')}</label>
                                <input type="date" value={uploadDate} onChange={e => setUploadDate(e.target.value)} className="input" />
                            </div>
                            <div>
                                <label className="text-xs font-bold uppercase text-muted-foreground mb-2 block">{t('common.session_type')}</label>
                                <select value={sessionType} onChange={e => setSessionType(e.target.value)} className="input">
                                    <option value="training">{t('sessions.training')}</option>
                                    <option value="match">{t('sessions.match')}</option>
                                </select>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 bg-primary/5 dark:bg-blue-900/20 p-4 rounded-2xl border border-blue-100 dark:border-blue-900/30">
                            <Check className="text-primary/50" />
                            <span className="text-sm font-bold text-primary dark:text-blue-400">
                                {Object.keys(playersMap).length} {t('sessions.players_linked')} {rawData.length} {t('sessions.detected')}
                            </span>
                        </div>
                    </div>

                    <div className="bg-card rounded-[2rem] border border-border overflow-hidden shadow-xl">
                        <table className="w-full text-left">
                            <thead className="bg-muted/50 text-[10px] uppercase font-black tracking-widest text-muted-foreground border-b border-border">
                                <tr>
                                    <th className="p-4">{t('common.player')} (CSV)</th>
                                    <th className="p-4">{t('common.linked_to')}</th>
                                    <th className="p-4">{t('common.load_short')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {rawData.map((row, i) => {
                                    const csvName = row[mapping['player_name']]
                                    const playerId = playersMap[csvName]
                                    return (
                                        <tr key={i} className="hover:bg-muted/30 transition-colors">
                                            <td className="p-4 font-bold">{csvName}</td>
                                            <td className="p-4">
                                                <select
                                                    className="input py-1 text-sm bg-background"
                                                    value={playerId || ''}
                                                    onChange={(e) => setPlayersMap({ ...playersMap, [csvName]: e.target.value })}
                                                >
                                                    <option value="">-- {t('common.dont_link')} --</option>
                                                    {dbPlayers.map(p => <option key={p.id} value={p.id}>{p.name} (#{p.number})</option>)}
                                                </select>
                                            </td>
                                            <td className="p-4">
                                                {playerId ? (
                                                    <div className="w-8 h-8 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
                                                        <Check size={16} />
                                                    </div>
                                                ) : (
                                                    <div className="w-8 h-8 bg-muted text-muted-foreground rounded-full flex items-center justify-center">
                                                        <X size={16} />
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex justify-end gap-4 pb-10">
                        <button onClick={() => setStep(2)} className="px-8 py-3 rounded-xl bg-muted text-muted-foreground font-bold hover:bg-muted/80">{t('common.back')}</button>
                        <button
                            onClick={handleUpload}
                            disabled={loading}
                            className="px-12 py-4 rounded-2xl bg-primary text-primary-foreground font-black shadow-xl flex items-center gap-2 hover:scale-105 transition-all shadow-primary/20"
                        >
                            {loading ? <RefreshCw className="animate-spin" /> : <Save />}
                            {t('common.confirm_save_all')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}

function RefreshCw(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
            <path d="M3 21v-5h5" />
        </svg>
    )
}
