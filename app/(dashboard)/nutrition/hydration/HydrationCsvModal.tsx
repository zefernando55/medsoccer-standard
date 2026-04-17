'use client'

import { useState } from 'react'
import { X, Upload, FileText, AlertCircle, Check, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import { useI18n } from '@/lib/i18n/I18nContext'

interface Player {
    id: string
    name: string
}

interface CSVImportModalProps {
    players: Player[]
    organizationId: string
    supabase: any
    onClose: () => void
    onSuccess: () => void
}

export default function CSVImportModal({ players, organizationId, supabase, onClose, onSuccess }: CSVImportModalProps) {
    const { t } = useI18n()
    const [file, setFile] = useState<File | null>(null)
    const [loading, setLoading] = useState(false)
    const [preview, setPreview] = useState<any[]>([])
    const [error, setError] = useState<string | null>(null)

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (selectedFile) {
            setFile(selectedFile)
            parseCSV(selectedFile)
        }
    }

    const normalize = (s: string) =>
        (s || '').toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/[#\d]+/g, '')
            .replace(/[^a-z]/g, '')
            .trim()

    const parseCSV = (file: File) => {
        const reader = new FileReader()
        reader.onload = (e) => {
            const text = e.target?.result as string
            const lines = text.split(/\r?\n/).filter(line => line.trim())
            if (lines.length < 2) return

            // Detect separator (comma or semicolon)
            const firstLine = lines[0]
            const separator = firstLine.includes(';') ? ';' : ','
            const headers = firstLine.split(separator).map(h => h.trim().toLowerCase().replace(/^["']|["']$/g, ''))

            const results = []
            for (let i = 1; i < lines.length; i++) {
                // Strip quotes from values
                const values = lines[i].split(separator).map(v => v.trim().replace(/^["']|["']$/g, ''))
                const entry: any = {}
                headers.forEach((h, idx) => {
                    if (h === '__proto__' || h === 'constructor' || h === 'prototype') return
                    entry[h] = values[idx]
                })

                // Try to find player with multiple field support
                const playerName = entry.player || entry.nombre || entry.jugador || entry.name || entry.user || entry.usuario
                if (playerName) {
                    const cleanName = normalize(playerName)
                    const player = players.find(p => {
                        const localNorm = normalize(p.name)
                        return localNorm.includes(cleanName) || cleanName.includes(localNorm)
                    })
                    if (player) {
                        entry.player_id = player.id
                        entry.player_name = player.name
                    }
                }

                results.push(entry)
            }
            setPreview(results)
        }
        reader.readAsText(file)
    }

    const handleImport = async () => {
        const validRows = preview.filter(row => row.player_id)
        if (validRows.length === 0) {
            setError(t('nutrition.mx3.csv_modal.no_data'))
            return
        }

        setLoading(true)
        setError(null)

        try {
            const logsToInsert = validRows.map(row => {
                const rawDate = row.date || row.fecha || row.time || row.tiempo || row.created_at || format(new Date(), 'yyyy-MM-dd')

                // 1. Limpiar basura y sacar solo la parte de la fecha
                let cleanDate = String(rawDate).replace(/["']/g, '').split(' ')[0].split('T')[0]

                // 2. Separar por /, - o .
                const parts = cleanDate.split(/[-/.]/).map(p => p.trim())
                let date = cleanDate

                if (parts.length === 3) {
                    let y, m, d
                    if (parts[0].length === 4) { // YYYY-MM-DD
                        [y, m, d] = parts
                    } else if (parts[2].length === 4) { // DD-MM-YYYY o MM-DD-YYYY
                        [d, m, y] = parts
                    } else {
                        // Formato desconocido, mantenemos original
                        [d, m, y] = parts
                    }

                    // 3. Autocorrección si mes > 12 (ej. 1/24/2026 -> 2026-01-24)
                    if (parseInt(m) > 12) {
                        const temp = m
                        m = d
                        d = temp
                    }

                    // 4. Asegurar formato YYYY-MM-DD
                    date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
                }

                const parseNum = (val: any) => {
                    if (val === undefined || val === null || val === '') return null
                    const n = parseFloat(String(val).replace(',', '.'))
                    return isNaN(n) ? null : n
                }

                return {
                    organization_id: organizationId,
                    player_id: row.player_id,
                    date: date,
                    sosm: parseNum(row.sosm || row.mosm || row.valor || row.value || row.hydration),
                    hydration_status: row.status || row.estado || null,
                    pre_weight: parseNum(row.pre_weight || row.peso_pre || row.preweight),
                    post_weight: parseNum(row.post_weight || row.peso_post || row.postweight),
                    urine_color: parseInt(String(row.urine_color || row.orina || row.color)) || 1,
                    updated_at: new Date().toISOString()
                }
            })

            let successCount = 0

            // MANUAL UPSERT to avoid constraint issues and provide better error tracking
            for (const item of logsToInsert) {
                const { data: existing } = await supabase
                    .from('hydration_logs')
                    .select('id')
                    .eq('player_id', item.player_id)
                    .eq('date', item.date)
                    .maybeSingle()

                if (existing) {
                    const { error: updateError } = await supabase
                        .from('hydration_logs')
                        .update({
                            sosm: item.sosm,
                            hydration_status: item.hydration_status,
                            pre_weight: item.pre_weight,
                            post_weight: item.post_weight,
                            urine_color: item.urine_color,
                            updated_at: item.updated_at
                        })
                        .eq('id', existing.id)
                    if (updateError) throw updateError
                    successCount++
                } else {
                    const { error: insertError } = await supabase
                        .from('hydration_logs')
                        .insert([item])
                    if (insertError) throw insertError
                    successCount++
                }
            }

            onSuccess()
            onClose()
        } catch (err: any) {
            console.error('CRITICAL IMPORT ERROR:', err)

            // Build a human-readable error from the complex Supabase error object
            let detail = 'Error desconocido'
            if (err.message) detail = err.message
            else if (err.code) detail = `Código DB: ${err.code} - ${err.hint || ''}`
            else if (typeof err === 'object') {
                try { detail = JSON.stringify(err, Object.getOwnPropertyNames(err)) } catch { detail = String(err) }
            } else detail = String(err)

            setError(`${t('common.error')}: ${detail.substring(0, 200)}`)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
            <div className="bg-card w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden border border-border flex flex-col max-h-[90vh]">
                <div className="p-8 border-b border-border bg-emerald-500/5 flex justify-between items-center">
                    <div>
                        <h2 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-3">
                            <Upload className="w-6 h-6 text-emerald-500" />
                            {t('nutrition.mx3.csv_modal.title')}
                        </h2>
                        <p className="text-xs text-muted-foreground mt-1">{t('nutrition.mx3.csv_modal.subtitle')}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-muted rounded-full transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 space-y-6">
                    {!file ? (
                        <label className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-3xl p-12 hover:bg-muted/30 transition-all cursor-pointer group">
                            <FileText className="w-12 h-12 text-muted-foreground group-hover:text-primary transition-colors mb-4" />
                            <span className="text-sm font-bold text-foreground">{t('nutrition.mx3.csv_modal.select_file')}</span>
                            <span className="text-xs text-muted-foreground mt-1">{t('nutrition.mx3.csv_modal.drag_drop')}</span>
                            <input type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
                        </label>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between bg-muted/30 p-4 rounded-2xl border border-border">
                                <div className="flex items-center gap-3">
                                    <FileText className="w-5 h-5 text-primary" />
                                    <span className="text-sm font-bold truncate max-w-[200px]">{file.name}</span>
                                </div>
                                <button onClick={() => { setFile(null); setPreview([]); }} className="text-xs font-black uppercase text-red-500 hover:text-red-600">{t('nutrition.mx3.csv_modal.change')}</button>
                            </div>

                            <div className="bg-muted/10 rounded-2xl border border-border overflow-hidden">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-muted/30 border-b border-border">
                                        <tr>
                                            <th className="px-4 py-2 font-black uppercase tracking-widest text-muted-foreground">{t('nutrition.mx3.csv_modal.original')}</th>
                                            <th className="px-4 py-2 font-black uppercase tracking-widest text-muted-foreground">{t('nutrition.mx3.csv_modal.recognized')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {preview.slice(0, 10).map((row, i) => (
                                            <tr key={i}>
                                                <td className="px-4 py-2 font-medium">{row.player || row.nombre || row.name || '---'}</td>
                                                <td className="px-4 py-2">
                                                    {row.player_id ? (
                                                        <span className="text-emerald-600 font-bold flex items-center gap-1">
                                                            <Check className="w-3 h-3" /> {row.player_name}
                                                        </span>
                                                    ) : (
                                                        <span className="text-amber-500 font-bold flex items-center gap-1">
                                                            <AlertCircle className="w-3 h-3" /> {t('nutrition.mx3.csv_modal.not_recognized')}
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {preview.length > 10 && (
                                    <div className="p-2 text-center text-[10px] text-muted-foreground border-t border-border">
                                        {t('nutrition.mx3.csv_modal.more_rows', { count: preview.length - 10 })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
                            <AlertCircle className="w-5 h-5 flex-shrink-0" />
                            <p className="text-xs font-bold">{error}</p>
                        </div>
                    )}
                </div>

                <div className="p-8 border-t border-border bg-muted/10 flex gap-4">
                    <button
                        onClick={onClose}
                        className="flex-1 bg-muted text-muted-foreground px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-muted/80 transition-all"
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        disabled={loading || !file || preview.length === 0}
                        onClick={handleImport}
                        className="flex-1 bg-primary text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all shadow-lg shadow-primary/25 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                        {loading ? t('nutrition.mx3.csv_modal.processing') : t('nutrition.mx3.csv_modal.import_btn')}
                    </button>
                </div>
            </div>
        </div>
    )
}
