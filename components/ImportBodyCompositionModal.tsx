'use client'

import { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import * as XLSX from 'xlsx'
import { UploadCloud, Shield, Check, AlertTriangle, ArrowRight, Save, Database, Activity, Gauge, X, FileSpreadsheet } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useOrganizationId } from '@/hooks/useOrganizationId'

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
    const [step, setStep] = useState(1) // 1: Upload, 2: Preview & Match
    const [file, setFile] = useState<File | null>(null)
    const [rawData, setRawData] = useState<ParsedRow[]>([])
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
        const { data } = await supabase.from('players').select('id, name, number').is('deleted_at', null).eq('organization_id', organizationId)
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
            const data = e.target?.result
            const workbook = XLSX.read(data, { type: 'binary' })
            const sheetName = workbook.SheetNames[0]
            const sheet = workbook.Sheets[sheetName]
            const parsedData = XLSX.utils.sheet_to_json<ParsedRow>(sheet)

            if (parsedData.length > 0) {
                setRawData(parsedData)
                autoMatchPlayers(parsedData)
                setStep(2)
            }
        }
        reader.readAsBinaryString(file)
    }

    const autoMatchPlayers = (data: ParsedRow[]) => {
        const map: Record<string, string> = {}
        const uniqueNames = Array.from(new Set(data.map(r => r.Name || r.name || r.Jugador || r.f_name).filter(Boolean)))

        let matched = 0
        uniqueNames.forEach(name => {
            const nameStr = String(name).toLowerCase().trim()
            // Try Direct Name matching in DB
            const playerMatch = dbPlayers.find(p =>
                p.name.toLowerCase().includes(nameStr) ||
                nameStr.includes(p.name.toLowerCase())
            )

            if (playerMatch) {
                map[String(name)] = playerMatch.id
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
                const nameInCsv = row.Name || row.name || row.Jugador || row.f_name
                const playerId = playersMap[nameInCsv]

                if (!playerId) return null

                // Format Date
                const rawDate = row.Date || row.date || row.Fecha || row.b_date
                let formattedDate = new Date().toISOString().split('T')[0]

                if (rawDate) {
                    if (!isNaN(Number(rawDate)) && Number(rawDate) > 40000) {
                        // Excel serial date
                        formattedDate = new Date((Number(rawDate) - 25569) * 86400 * 1000).toISOString().split('T')[0]
                    } else {
                        const d = new Date(rawDate)
                        if (!isNaN(d.getTime())) {
                            formattedDate = d.toISOString().split('T')[0]
                        }
                    }
                }

                return {
                    player_id: playerId,
                    assessment_date: formattedDate,
                    weight: parseFloat(row.Weight || row.weight || row.Peso || row.b_weight || 0),
                    faulkner_fat_percent: parseFloat(row.Faulkner || row.faulkner || row['% Fat'] || row['% Grasa'] || 0),
                    skinfold_sum: parseFloat(row.Sum || row.sum || row.Sumatoria || row['Skinfold Sum'] || 0),
                    notes: row.Notes || row.notes || row.Notas || null,
                    organization_id: organizationId
                }
            }).filter(Boolean)

            // Deduplicate payload to avoid "ON CONFLICT DO UPDATE command cannot affect row a second time"
            const deduplicatedMap = new Map();
            payload.forEach(item => {
                const key = `${item.player_id}_${item.assessment_date}`;
                deduplicatedMap.set(key, item);
            });
            const finalPayload = Array.from(deduplicatedMap.values());

            if (finalPayload.length === 0) throw new Error('No hay datos válidos para importar.')

            const { error } = await supabase.from('body_composition').upsert(finalPayload, {
                onConflict: 'player_id, assessment_date'
            })

            if (error) throw error

            alert(`Importación completada: ${payload.length} registros guardados.`)
            if (onSuccess) onSuccess()
            onClose()
            router.refresh()
        } catch (error: any) {
            alert('Error al importar: ' + error.message)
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
                        Importar Composición Corporal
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
                            <h3 className="text-2xl font-black text-foreground mb-2">Arrastra tu archivo CSV o Excel</h3>
                            <p className="text-muted-foreground font-medium">Soporta columnas: Nombre, Peso, % Grasa (Faulkner), Sumatoria, Fecha</p>
                        </div>
                    ) : (
                        <div className="space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="bg-muted/30 p-6 rounded-3xl border border-border">
                                    <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">Registros Encontrados</p>
                                    <p className="text-3xl font-black text-foreground">{stats.total}</p>
                                </div>
                                <div className="bg-emerald-500/10 p-6 rounded-3xl border border-emerald-500/20">
                                    <p className="text-[10px] font-black uppercase text-emerald-600 mb-1">Jugadores Identificados</p>
                                    <p className="text-3xl font-black text-emerald-600">{Object.keys(playersMap).length}</p>
                                </div>
                                <div className="bg-orange-500/10 p-6 rounded-3xl border border-orange-500/20">
                                    <p className="text-[10px] font-black uppercase text-orange-600 mb-1">Sin Vincular</p>
                                    <p className="text-3xl font-black text-orange-600">{Array.from(new Set(rawData.map(r => r.Name || r.name || r.Jugador || r.f_name))).length - Object.keys(playersMap).length}</p>
                                </div>
                            </div>

                            <div className="border border-border rounded-3xl overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-muted text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                        <tr>
                                            <th className="p-4">Nombre (CSV)</th>
                                            <th className="p-4">Jugador (DB)</th>
                                            <th className="p-4 text-center">Peso</th>
                                            <th className="p-4 text-center">% Grasa</th>
                                            <th className="p-4 text-center">Sumatoria</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/50">
                                        {Array.from(new Set(rawData.map(r => r.Name || r.name || r.Jugador || r.f_name))).map((csvName, idx) => {
                                            const nameKey = String(csvName)
                                            const row = rawData.find(r => (r.Name || r.name || r.Jugador || r.f_name) === nameKey) || {}
                                            return (
                                                <tr key={idx} className="hover:bg-muted/20">
                                                    <td className="p-4 font-bold text-sm">{nameKey}</td>
                                                    <td className="p-4">
                                                        <select
                                                            className="bg-muted border-none rounded-lg p-2 text-xs font-bold w-full max-w-[200px]"
                                                            value={playersMap[nameKey] || ''}
                                                            onChange={e => setPlayersMap({ ...playersMap, [nameKey]: e.target.value })}
                                                        >
                                                            <option value="">-- Seleccionar --</option>
                                                            {dbPlayers.map(p => (
                                                                <option key={p.id} value={p.id}>{p.name}</option>
                                                            ))}
                                                        </select>
                                                    </td>
                                                    <td className="p-4 text-center font-mono text-xs">{row.Weight || row.weight || row.Peso || '-'}</td>
                                                    <td className="p-4 text-center font-mono text-xs">{row.Faulkner || row.faulkner || row['% Fat'] || row['% Grasa'] || '-'}</td>
                                                    <td className="p-4 text-center font-mono text-xs">{row.Sum || row.sum || row.Sumatoria || '-'}</td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-6 border-t border-border bg-muted/30 flex justify-between">
                    <button
                        onClick={() => step === 2 ? setStep(1) : onClose()}
                        className="px-6 py-3 rounded-2xl font-bold text-muted-foreground hover:bg-muted transition-colors"
                    >
                        {step === 2 ? 'Atrás' : 'Cancelar'}
                    </button>
                    {step === 2 && (
                        <button
                            onClick={handleUpload}
                            disabled={loading || Object.keys(playersMap).length === 0}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-3 rounded-2xl font-black shadow-lg disabled:opacity-50 flex items-center gap-2"
                        >
                            {loading ? <Activity className="animate-spin" /> : <Save size={18} />}
                            Confirmar Importación
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
