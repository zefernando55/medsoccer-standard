'use client'

import { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import * as XLSX from 'xlsx'
import { UploadCloud, Shield, Check, AlertTriangle, ArrowRight, Save, Database, Activity, Gauge } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface ParsedRow {
    [key: string]: any
}

export default function ImportVALDClient() {
    const [step, setStep] = useState(1) // 1: Upload, 2: Preview & Match, 3: Success
    const [file, setFile] = useState<File | null>(null)
    const [rawData, setRawData] = useState<ParsedRow[]>([])
    const [headers, setHeaders] = useState<string[]>([])
    const [loading, setLoading] = useState(false)
    const [playersMap, setPlayersMap] = useState<Record<string, string>>({}) // name_in_csv -> db_player_id
    const [dbPlayers, setDbPlayers] = useState<any[]>([])
    const [mappings, setExternalMappings] = useState<any[]>([])
    const [stats, setStats] = useState({ total: 0, errors: 0 })
    const matchedCount = Object.keys(playersMap).length

    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()

    useEffect(() => {
        loadData()
    }, [])

    const loadData = async () => {
        const { data: p } = await supabase.from('players').select('id, name, number').is('deleted_at', null).eq('organization_id', organizationId)
        if (p) setDbPlayers(p)

        const { data: m } = await supabase.from('player_external_mapping').select('*').eq('organization_id', organizationId)
        if (m) setExternalMappings(m)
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
                    setHeaders(Object.keys(parsedData[0]))
                    setRawData(parsedData)
                    autoMatchPlayers(parsedData)
                    setStep(2)
                } else {
                    alert('El archivo parece estar vacío.')
                }
            } catch (err: any) {
                alert('Error al procesar el archivo: ' + err.message)
            }
        }
        reader.readAsArrayBuffer(file)
    }

    const getRowValue = (row: ParsedRow, keys: string[]) => {
        const rowKeys = Object.keys(row);
        for (const k of keys) {
            const match = rowKeys.find(rk => rk.toLowerCase().trim() === k.toLowerCase());
            if (match !== undefined) return row[match];
        }
        return null;
    }

    const getRowName = (row: ParsedRow) => {
        return getRowValue(row, ['Name', 'Jugador', 'Player', 'Nombre', 'f_name', 'Full Name', 'Nombre de Jugador', 'Athlete'])
    }

    const autoMatchPlayers = (data: ParsedRow[]) => {
        const map: Record<string, string> = {}
        const uniqueNames = Array.from(new Set(data.map(getRowName).filter(Boolean))) as string[]

        let matched = 0
        uniqueNames.forEach(name => {
            // 1. Try via mappings (ExternalId or Name matching Mapping table)
            const row = data.find(r => getRowName(r) === name)
            const extId = getRowValue(row || {}, ['ExternalId', 'External Id', 'ID Externo'])

            let playerMatch = null

            if (extId) {
                const mapping = mappings.find(m => m.external_id === extId.toString() && m.platform_name === 'vald')
                if (mapping) playerMatch = dbPlayers.find(p => p.id === mapping.player_id)
            }

            // 2. Try via Direct Name matching in DB
            if (!playerMatch) {
                const nameStr = name.toString().toLowerCase().trim()
                playerMatch = dbPlayers.find(p =>
                    p.name.toLowerCase() === nameStr ||
                    p.name.toLowerCase().includes(nameStr) ||
                    nameStr.includes(p.name.toLowerCase())
                )
            }

            if (playerMatch) {
                map[name.toString()] = playerMatch.id
                matched++
            }
        })

        setPlayersMap(map)
        setStats({ total: data.length, errors: uniqueNames.length - matched })
    }

    const handleUpload = async () => {
        if (!organizationId) {
            alert('Error: No se ha detectado tu organización. Por favor, recarga la página.')
            return
        }
        setLoading(true)
        try {
            const payload = rawData.map(row => {
                const nameInCsv = getRowName(row)
                if (!nameInCsv) return null
                const playerId = playersMap[nameInCsv]

                if (!playerId) return null

                // Format Date (VALD can export DD/MM/YYYY or MM/DD/YYYY)
                const rawDate = getRowValue(row, ['Date', 'Fecha', 'test_date'])
                let formattedDate = rawDate

                if (rawDate) {
                    const dateStr = String(rawDate)

                    // Handle Excel numeric date serials
                    if (!isNaN(Number(rawDate)) && Number(rawDate) > 40000) {
                        const excelDate = new Date((Number(rawDate) - 25569) * 86400 * 1000)
                        formattedDate = excelDate.toISOString().split('T')[0]
                    } else if (dateStr.includes('/')) {
                        const parts = dateStr.split('/')
                        if (parts[0].length === 2 && parts[2].length === 4) {
                            // Assuming DD/MM/YYYY
                            formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`
                        }
                    } else if (dateStr.includes('-')) {
                        formattedDate = dateStr
                    }
                }

                return {
                    player_id: playerId,
                    test_date: formattedDate,
                    test_time: getRowValue(row, ['Time', 'Hora']) || null,
                    device: getRowValue(row, ['Device', 'Dispositivo', 'Plataforma']) || 'VALD',
                    test_type: getRowValue(row, ['Type', 'Tipo']) || (getRowValue(row, ['Test']) ? 'Strength' : 'Unknown'),
                    movement: getRowValue(row, ['Movement', 'Test', 'Movimiento']) || null,
                    position: getRowValue(row, ['Position', 'Posición']) || null,
                    direction: getRowValue(row, ['Direction', 'Dirección']) || null,
                    left_value: parseFloat(getRowValue(row, ['L Max Force (N)', 'L Max ROM (°)', 'Left Max Force (N)', 'Izq']) || 0),
                    right_value: parseFloat(getRowValue(row, ['R Max Force (N)', 'R Max ROM (°)', 'Right Max Force (N)', 'Der']) || 0),
                    imbalance_pct: parseFloat(getRowValue(row, ['Force Asymmetry (%)', 'ROM Asymmetry (%)', 'Max Imbalance', 'Asymmetry', 'Asimetría']) || 0),
                    left_rfd: parseFloat(getRowValue(row, ['L Max RFD (N/s)', 'L RFD (N/s)', 'RFD Izq']) || 0),
                    right_rfd: parseFloat(getRowValue(row, ['R Max RFD (N/s)', 'R RFD (N/s)', 'RFD Der']) || 0),
                    notes: getRowValue(row, ['Notes', 'notes', 'Notas', 'Observaciones']) || null,
                    raw_metrics: row,
                    organization_id: organizationId
                }
            }).filter(Boolean) as any[]

            // Deduplicate payload to avoid "ON CONFLICT DO UPDATE command cannot affect row a second time"
            const deduplicatedMap = new Map();
            payload.forEach(item => {
                const key = `${item.player_id}_${item.test_date}_${item.test_time || '00:00:00'}_${item.movement || 'default'}`;
                deduplicatedMap.set(key, item);
            });
            const finalPayload = Array.from(deduplicatedMap.values());

            if (finalPayload.length === 0) throw new Error('No hay datos válidos para subir (asegúrate de vincular los jugadores).')

            const { error } = await supabase.from('vald_tests').upsert(finalPayload, {
                onConflict: 'player_id,test_date,test_time,movement'
            })
            if (error) {
                console.error('Error de Supabase al insertar:', error)
                throw error
            }

            alert(`Sincronización completada: ${payload.length} registros guardados en VALD Hub.`)
            router.push('/players')
        } catch (error: any) {
            alert('Error al subir a la BD: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="space-y-8 animate-fade-in max-w-5xl mx-auto pb-20">
            <div className="flex items-center gap-4">
                <div className="p-4 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl text-indigo-600 dark:text-indigo-400 shadow-lg">
                    <Shield size={32} />
                </div>
                <div>
                    <h1 className="text-3xl font-black text-foreground tracking-tight">Sincronizador VALD Performance</h1>
                    <p className="text-muted-foreground font-medium">Importa datos de ForceFrame, DynaMo y ForceDecks mediante exportaciones CSV.</p>
                </div>
            </div>

            {step === 1 && (
                <div
                    {...getRootProps()}
                    className={`
                        border-4 border-dashed rounded-[3rem] p-24 text-center cursor-pointer transition-all duration-300
                        ${isDragActive ? 'border-indigo-500 bg-indigo-500/10 scale-[0.98]' : 'border-border hover:border-indigo-500/50 bg-card shadow-xl'}
                    `}
                >
                    <input {...getInputProps()} />
                    <UploadCloud className="w-20 h-20 text-indigo-400 mx-auto mb-6 animate-bounce-slow" />
                    <h2 className="text-2xl font-black text-foreground mb-2">Suelta tu exportación de VALD</h2>
                    <p className="text-muted-foreground">Soporta archivos directos de ForceFrame y DynaMo (.csv)</p>
                    <div className="mt-8 flex justify-center gap-4">
                        <span className="px-4 py-2 bg-muted rounded-full text-xs font-black uppercase tracking-widest opacity-60">ForceFrame</span>
                        <span className="px-4 py-2 bg-muted rounded-full text-xs font-black uppercase tracking-widest opacity-60">DynaMo</span>
                        <span className="px-4 py-2 bg-muted rounded-full text-xs font-black uppercase tracking-widest opacity-60">NordBord</span>
                    </div>
                </div>
            )}

            {step === 2 && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-card p-6 rounded-3xl border border-border shadow-md">
                            <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">Registros Detectados</p>
                            <p className="text-3xl font-black text-indigo-600">{stats.total}</p>
                        </div>
                        <div className="bg-card p-6 rounded-3xl border border-border shadow-md">
                            <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">Jugadores Identificados</p>
                            <p className="text-3xl font-black text-emerald-600">{matchedCount}</p>
                        </div>
                        <div className="bg-card p-6 rounded-3xl border border-border shadow-md">
                            <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">Pendientes de Mapeo</p>
                            <p className="text-3xl font-black text-orange-500">{Array.from(new Set(rawData.map(getRowName).filter(Boolean))).length - matchedCount}</p>
                        </div>
                    </div>

                    <div className="bg-card border border-border rounded-[2.5rem] shadow-2xl overflow-hidden">
                        <div className="p-6 bg-muted/30 border-b border-border flex justify-between items-center">
                            <h3 className="font-black text-lg flex items-center gap-2">
                                <Activity className="text-indigo-600" />
                                Revisión de Datos
                            </h3>
                            <button onClick={() => setStep(1)} className="text-xs font-bold text-muted-foreground hover:text-foreground underline">Cambiar archivo</button>
                        </div>
                        <div className="overflow-x-auto max-h-[450px]">
                            <table className="w-full text-left">
                                <thead className="bg-muted text-[10px] font-black uppercase tracking-widest text-muted-foreground sticky top-0 z-10">
                                    <tr>
                                        <th className="p-4">Jugador (VALD)</th>
                                        <th className="p-4">Vinculación Local</th>
                                        <th className="p-4">Prueba</th>
                                        <th className="p-4 text-center">Izq</th>
                                        <th className="p-4 text-center">Der</th>
                                        <th className="p-4 text-center">Asimetría</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/50">
                                    {Array.from(new Set(rawData.map(getRowName).filter(Boolean))).map((csvName, idx) => {
                                        const rows = rawData.filter(r => getRowName(r) === csvName)
                                        const firstRow = rows[0]
                                        const dbId = playersMap[csvName]
                                        const dbPlayer = dbPlayers.find(p => p.id === dbId)

                                        return (
                                            <tr key={idx} className={`hover:bg-muted/20 transition-colors ${!dbId ? 'bg-orange-500/5' : ''}`}>
                                                <td className="p-4">
                                                    <p className="font-bold text-sm">{csvName}</p>
                                                    <p className="text-[10px] text-muted-foreground">{getRowValue(firstRow, ['ExternalId', 'External Id', 'ID Externo']) || 'Sin ID Externo'}</p>
                                                </td>
                                                <td className="p-4">
                                                    {dbId ? (
                                                        <div className="flex items-center gap-2 text-emerald-600 font-black text-xs bg-emerald-500/10 px-3 py-1.5 rounded-full w-fit">
                                                            <Check size={14} /> {dbPlayer?.name}
                                                        </div>
                                                    ) : (
                                                        <select
                                                            className="text-xs font-bold border-orange-200 bg-orange-50 rounded-xl px-2 py-1 outline-none focus:ring-2 focus:ring-orange-500"
                                                            onChange={(e) => setPlayersMap({ ...playersMap, [csvName]: e.target.value })}
                                                            value={playersMap[csvName] || ''}
                                                        >
                                                            <option value="">-- Vincular --</option>
                                                            {dbPlayers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                                        </select>
                                                    )}
                                                </td>
                                                <td className="p-4">
                                                    <p className="text-xs font-bold">{getRowValue(firstRow, ['Movement', 'Test', 'Movimiento']) || 'Varios'}</p>
                                                    <p className="text-[10px] text-muted-foreground italic">{rows.length} ejecuciones</p>
                                                </td>
                                                <td className="p-4 text-center font-mono font-bold text-xs">
                                                    {parseFloat(getRowValue(firstRow, ['L Max Force (N)', 'L Max ROM (°)', 'Left Max Force (N)', 'Izq']) || 0).toFixed(1)}
                                                </td>
                                                <td className="p-4 text-center font-mono font-bold text-xs">
                                                    {parseFloat(getRowValue(firstRow, ['R Max Force (N)', 'R Max ROM (°)', 'Right Max Force (N)', 'Der']) || 0).toFixed(1)}
                                                </td>
                                                <td className="p-4 text-center">
                                                    <div className="inline-block px-2 py-1 bg-muted rounded font-mono text-xs font-black">
                                                        {getRowValue(firstRow, ['Force Asymmetry (%)', 'ROM Asymmetry (%)', 'Max Imbalance', 'Asymmetry', 'Asimetría']) || '--'}
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="flex justify-end gap-4">
                        <button
                            onClick={handleUpload}
                            disabled={loading || matchedCount === 0}
                            className="bg-indigo-600 text-white px-10 py-5 rounded-[2rem] font-black text-xl shadow-2xl hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:grayscale flex items-center gap-3"
                        >
                            {loading ? (
                                <><Database className="animate-pulse" /> Sincronizando...</>
                            ) : (
                                <><Save size={24} /> Confirmar Importación VALD</>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
