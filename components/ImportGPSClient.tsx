'use client'

import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import * as XLSX from 'xlsx'
import { UploadCloud, FileSpreadsheet, Check, AlertTriangle, ArrowRight, Save, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

interface ParsedRow {
    [key: string]: any
}

// Standard Metrics Mapping (Updated)
const METRICS_MAP = [
    { id: 'total_distance', label: 'Distancia Total (m)', keywords: ['total distance', 'distancia total', 'volumen', 'odometer'] },
    { id: 'total_distance_min', label: 'Distancia/min (m/min)', keywords: ['dist/min', 'distance/min', 'intensity'] },
    { id: 'max_speed', label: 'Max Vel (km/h)', keywords: ['max speed', 'vmax', 'top speed', 'vel max'] },
    { id: 'hsr_total', label: 'SAI (Suma Alta Intensidad >21)', keywords: ['sai', 'high speed total', 'hsr total', 'hsd total'] },
    { id: 'hsr_21_24', label: 'HSR 21-24 km/h', keywords: ['21-24', 'z4', 'zone 4'] },
    { id: 'hsr_24_28', label: 'HSR 24-28 km/h', keywords: ['24-28', 'z5', 'zone 5'] },
    { id: 'hsr_plus_28', label: 'HSR >28 km/h', keywords: ['>28', '28+', 'z6', 'sprint'] },
    { id: 'hsr_efforts', label: 'HSR Efforts (Count)', keywords: ['hsr efforts', 'esfuerzos hsr'] },
    { id: 'player_load', label: 'Player Load (Arb)', keywords: ['player load', 'load', 'carga'] },
    { id: 'hmld', label: 'HMLD (m)', keywords: ['hmld', 'high metabolic'] },
    { id: 'explosive_efforts', label: 'Explosive Efforts', keywords: ['explosive', 'explosivos'] },
    { id: 'accelerations', label: 'Acc3 (Count)', keywords: ['acc3', 'acc >3', 'aceleraciones', 'accel'] },
    { id: 'decelerations', label: 'Dcc3 (Count)', keywords: ['dec3', 'dec >3', 'desaceleraciones', 'decel'] },
    { id: 'hr_max', label: 'HR Max (bpm)', keywords: ['hr max', 'fc max', 'heart rate max'] },
    { id: 'hr_max_percent', label: 'HR Max %', keywords: ['%hr', '%fc', 'heart rate %'] },
    { id: 'red_zone', label: 'Red Zone (mins)', keywords: ['red zone', 'zona roja'] },
    { id: 'running_imbalance', label: 'Running Imbalance (%)', keywords: ['imbalance', 'asimetria'] },
]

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

    const supabase = createClient()
    const router = useRouter()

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
                loadDbPlayers()
                setStep(2)
            }
        }
        reader.readAsBinaryString(file)
    }

    const loadDbPlayers = async () => {
        const { data } = await supabase.from('players').select('id, name, number').is('deleted_at', null)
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
            // Use a Map to ensure uniqueness by player_id
            const uniquePayloadMap: Record<string, any> = {}

            for (const row of rawData) {
                const csvName = row[mapping['player_name']]
                const playerId = playersMap[csvName]

                if (playerId) {
                    // Calculate HSR Total (SAI) if missing, but bands are present
                    let hsrTotal = parseFloat(row[mapping['hsr_total']] || 0)
                    const hsr21 = parseFloat(row[mapping['hsr_21_24']] || 0)
                    const hsr24 = parseFloat(row[mapping['hsr_24_28']] || 0)
                    const hsr28 = parseFloat(row[mapping['hsr_plus_28']] || 0)

                    if (hsrTotal === 0 && (hsr21 > 0 || hsr24 > 0 || hsr28 > 0)) {
                        hsrTotal = hsr21 + hsr24 + hsr28
                    }

                    uniquePayloadMap[playerId] = {
                        player_id: playerId,
                        date: uploadDate,
                        session_type: sessionType,

                        // NEW METRICS
                        total_distance: parseFloat(row[mapping['total_distance']] || 0),
                        total_distance_min: parseFloat(row[mapping['total_distance_min']] || 0),
                        max_speed: parseFloat(row[mapping['max_speed']] || 0),

                        hsr_total: hsrTotal, // SAI
                        hsr_21_24: hsr21,
                        hsr_24_28: hsr24,
                        hsr_plus_28: hsr28,
                        hsr_efforts: parseInt(row[mapping['hsr_efforts']] || 0),

                        player_load: parseFloat(row[mapping['player_load']] || 0),
                        hmld: parseFloat(row[mapping['hmld']] || 0),
                        explosive_efforts: parseInt(row[mapping['explosive_efforts']] || 0),

                        accelerations: parseInt(row[mapping['accelerations']] || 0),
                        decelerations: parseInt(row[mapping['decelerations']] || 0),

                        hr_max: parseInt(row[mapping['hr_max']] || 0),
                        hr_max_percent: parseFloat(row[mapping['hr_max_percent']] || 0),
                        red_zone: parseFloat(row[mapping['red_zone']] || 0),
                        running_imbalance: parseFloat(row[mapping['running_imbalance']] || 0),
                    }
                }
            }

            const payload = Object.values(uniquePayloadMap)

            if (payload.length === 0) throw new Error('No hay jugadores vinculados válidos.')

            const { error } = await supabase.from('external_load').upsert(payload, { onConflict: 'player_id, date, session_type' })

            if (error) throw error

            alert(`Importación completada: ${payload.length} registros guardados.`)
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
                <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl text-blue-600 dark:text-blue-400">
                    <UploadCloud className="w-8 h-8" />
                </div>
                <div>
                    <h1 className="text-3xl font-bold text-foreground">Importar Carga Externa (GPS)</h1>
                    <p className="text-muted-foreground">Sube tus archivos de Catapult, StatSports o Wimu.</p>
                </div>
            </div>

            {/* --- STEP 1: UPLOAD --- */}
            {step === 1 && (
                <div
                    {...getRootProps()}
                    className={`
                        border-3 border-dashed rounded-[2rem] p-20 text-center cursor-pointer transition-all
                        ${isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 bg-card'}
                    `}
                >
                    <input {...getInputProps()} />
                    <FileSpreadsheet className="w-16 h-16 text-muted-foreground mx-auto mb-6" />
                    <p className="text-xl font-bold text-foreground">Arrastra tu archivo aquí</p>
                    <p className="text-muted-foreground mt-2">Soporta .xlsx, .xls y .csv</p>
                </div>
            )}

            {/* --- STEP 2: MAPPING --- */}
            {step === 2 && (
                <div className="bg-card p-8 rounded-[2rem] shadow-sm border border-border">
                    <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-foreground">
                        <Save className="w-5 h-5 text-primary" />
                        Mapeo de Columnas
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {/* Player Name Map */}
                        <div className="p-4 bg-muted/40 rounded-xl border border-border">
                            <label className="text-xs font-bold uppercase text-muted-foreground mb-2 block">Nombre del Jugador</label>
                            <select
                                className="input w-full"
                                value={mapping['player_name'] || ''}
                                onChange={(e) => setMapping({ ...mapping, player_name: e.target.value })}
                            >
                                <option value="">-- Seleccionar Columna --</option>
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
                                    <option value="">-- Ignorar --</option>
                                    {headers.map(h => <option key={h} value={h}>{h}</option>)}
                                </select>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-end mt-8 gap-4">
                        <button onClick={() => setStep(1)} className="btn bg-muted text-muted-foreground hover:bg-muted/80">Atrás</button>
                        <button
                            onClick={matchPlayers}
                            disabled={!mapping['player_name']}
                            className="btn btn-primary bg-primary text-primary-foreground shadow-lg flex items-center gap-2"
                        >
                            Continuar <ArrowRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            {/* --- STEP 3: PREVIEW & CONFIRM --- */}
            {step === 3 && (
                <div className="space-y-6">
                    {/* Config */}
                    <div className="card bg-card p-6 shadow-sm border border-border flex flex-wrap gap-6 items-center">
                        <div>
                            <label className="label">Fecha de Sesión</label>
                            <input type="date" value={uploadDate} onChange={e => setUploadDate(e.target.value)} className="input" />
                        </div>
                        <div>
                            <label className="label">Tipo de Sesión</label>
                            <select value={sessionType} onChange={e => setSessionType(e.target.value)} className="input">
                                <option value="training">Entrenamiento</option>
                                <option value="match">Partido</option>
                                <option value="readaptation">Readaptación</option>
                            </select>
                        </div>
                    </div>

                    {/* Preview Table */}
                    <div className="card bg-card shadow-sm border border-border overflow-hidden">
                        <div className="p-4 border-b border-border bg-muted/40 flex justify-between items-center">
                            <h3 className="font-bold text-foreground">Vista Previa ({rawData.length} filas)</h3>
                        </div>
                        <div className="overflow-x-auto max-h-[500px]">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-card sticky top-0 shadow-sm z-10">
                                    <tr>
                                        <th className="p-3 font-bold text-muted-foreground">Jugador (CSV)</th>
                                        <th className="p-3 font-bold text-muted-foreground">Vinculado a (BD)</th>
                                        {METRICS_MAP.map(m => mapping[m.id] && (
                                            <th key={m.id} className="p-3 font-bold text-gray-500">{m.label}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {rawData.map((row, i) => {
                                        const csvName = row[mapping['player_name']]
                                        const dbId = playersMap[csvName]
                                        const dbPlayer = dbPlayers.find(p => p.id === dbId)

                                        return (
                                            <tr key={i} className={!dbId ? 'bg-destructive/10' : 'hover:bg-muted/50 border-b border-border'}>
                                                <td className="p-3 font-medium text-foreground">{csvName}</td>
                                                <td className="p-3">
                                                    {dbId ? (
                                                        <span className="flex items-center gap-1 text-emerald-600 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full w-fit text-xs">
                                                            <Check className="w-3 h-3" /> {dbPlayer?.name}
                                                        </span>
                                                    ) : (
                                                        <div className="flex items-center gap-2">
                                                            <AlertTriangle className="w-4 h-4 text-destructive" />
                                                            <select
                                                                className="text-xs border-border bg-background rounded py-1"
                                                                onChange={(e) => setPlayersMap({ ...playersMap, [csvName]: e.target.value })}
                                                                defaultValue=""
                                                            >
                                                                <option value="">-- Vincular --</option>
                                                                {dbPlayers.map(p => (
                                                                    <option key={p.id} value={p.id}>{p.name}</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    )}
                                                </td>
                                                {METRICS_MAP.map(m => mapping[m.id] && (
                                                    <td key={m.id} className="p-3 text-gray-600">
                                                        {parseFloat(row[mapping[m.id]]).toFixed(1) || '-'}
                                                    </td>
                                                ))}
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="flex justify-end gap-4 pb-10">
                        <button onClick={() => setStep(2)} className="btn bg-gray-100 text-gray-600">Atrás</button>
                        <button
                            onClick={handleUpload}
                            disabled={loading}
                            className="btn btn-primary bg-green-600 hover:bg-green-700 text-white shadow-lg flex items-center gap-2 py-3 px-8 text-lg"
                        >
                            {loading ? 'Subiendo...' : 'Confirmar Importación'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
