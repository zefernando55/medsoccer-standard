'use client'

import { useState, useRef } from 'react'
import { Upload, FileText, Check, X, AlertCircle, Download } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import { useI18n } from '@/lib/i18n/I18nContext'

interface WellnessRow {
    player_name: string
    log_date: string
    sleep_quality?: number
    fatigue_level?: number
    stress_level?: number
    pain_level?: number
    mood_level?: number
    rpe?: number
    notes?: string
}

interface ParsedRow {
    raw: string[]
    mapped: WellnessRow | null
    error?: string
}

interface WellnessCSVImportProps {
    onSuccess?: () => void
    onClose: () => void
}

/**
 * CSV/Excel import for Wellness & RPE data — available in all plans
 * (basic plan can ONLY use this, advanced/pro can also use API)
 * 
 * Expected CSV columns (flexible header matching):
 * Jugador/Player, Fecha/Date, Sueño/Sleep, Fatiga/Fatigue,
 * Estrés/Stress, Dolor/Pain, Ánimo/Mood, RPE, Notas/Notes
 */
export default function WellnessCSVImport({ onSuccess, onClose }: WellnessCSVImportProps) {
    const { t } = useI18n()
    const { organizationId } = useCurrentOrganization()
    const supabase = createClient()
    const fileRef = useRef<HTMLInputElement>(null)

    const [step, setStep] = useState<'upload' | 'preview' | 'done'>('upload')
    const [rows, setRows] = useState<ParsedRow[]>([])
    const [importing, setImporting] = useState(false)
    const [importResult, setImportResult] = useState<{ success: number; errors: number } | null>(null)
    const [fileName, setFileName] = useState<string | null>(null)

    const HEADER_ALIASES: Record<string, keyof WellnessRow> = {
        jugador: 'player_name', player: 'player_name', nombre: 'player_name', name: 'player_name',
        fecha: 'log_date', date: 'log_date', 'log_date': 'log_date',
        sueño: 'sleep_quality', sleep: 'sleep_quality', 'sleep_quality': 'sleep_quality',
        fatiga: 'fatigue_level', fatigue: 'fatigue_level', 'fatigue_level': 'fatigue_level',
        estrés: 'fatigue_level', estres: 'fatigue_level', stress: 'stress_level', 'stress_level': 'stress_level',
        dolor: 'pain_level', pain: 'pain_level', 'pain_level': 'pain_level',
        ánimo: 'mood_level', animo: 'mood_level', mood: 'mood_level', 'mood_level': 'mood_level',
        rpe: 'rpe', esfuerzo: 'rpe', effort: 'rpe',
        notas: 'notes', notes: 'notes', observaciones: 'notes',
    }

    function parseCSV(text: string): ParsedRow[] {
        const lines = text.trim().split(/\r?\n/)
        if (lines.length < 2) return []

        const headers = lines[0].split(/[,;\t]/).map(h => h.trim().toLowerCase().replace(/['"]/g, ''))
        const fieldMap: Record<number, keyof WellnessRow> = {}
        headers.forEach((h, i) => {
            const mapped = HEADER_ALIASES[h]
            if (mapped) fieldMap[i] = mapped
        })

        return lines.slice(1).filter(l => l.trim()).map(line => {
            const cols = line.split(/[,;\t]/).map(c => c.trim().replace(/^["']|["']$/g, ''))

            if (!fieldMap[0]) {
                return { raw: cols, mapped: null, error: 'Columna de jugador no encontrada' }
            }

            const row: Partial<WellnessRow> = {}
            Object.entries(fieldMap).forEach(([idx, field]) => {
                const val = cols[Number(idx)]
                if (!val) return
                if (field === 'player_name' || field === 'log_date' || field === 'notes') {
                    (row as any)[field] = val
                } else {
                    const num = parseFloat(val)
                    if (!isNaN(num) && num >= 1 && num <= 10) {
                        (row as any)[field] = num
                    }
                }
            })

            if (!row.player_name) return { raw: cols, mapped: null, error: 'Nombre de jugador requerido' }
            if (!row.log_date) return { raw: cols, mapped: null, error: 'Fecha requerida' }

            // Normalize date to YYYY-MM-DD
            const dateParts = row.log_date.match(/(\d{1,4})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/)
            if (dateParts) {
                const [, a, b, c] = dateParts
                row.log_date = a.length === 4
                    ? `${a}-${b.padStart(2, '0')}-${c.padStart(2, '0')}`
                    : `${c}-${b.padStart(2, '0')}-${a.padStart(2, '0')}`
            }

            return { raw: cols, mapped: row as WellnessRow }
        })
    }

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        setFileName(file.name)

        const text = await file.text()
        const parsed = parseCSV(text)
        setRows(parsed)
        setStep('preview')
    }

    const handleImport = async () => {
        if (!organizationId) return
        setImporting(true)

        let success = 0
        let errors = 0

        // Fetch players to match by name
        const { data: players } = await supabase
            .from('players')
            .select('id, name')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)

        for (const row of rows) {
            if (!row.mapped) { errors++; continue }

            const player = players?.find(p =>
                p.name.toLowerCase().includes(row.mapped!.player_name.toLowerCase()) ||
                row.mapped!.player_name.toLowerCase().includes(p.name.toLowerCase())
            )
            if (!player) { errors++; continue }

            const { rpe, log_date, notes, ...wellnessFields } = row.mapped

            // Upsert wellness log
            const hasWellness = Object.values(wellnessFields).some(v => v !== undefined && v !== '')
            if (hasWellness) {
                const { error: wErr } = await supabase.from('wellness_logs').upsert({
                    player_id: player.id,
                    organization_id: organizationId,
                    log_date,
                    sleep_quality: wellnessFields.sleep_quality,
                    fatigue_level: wellnessFields.fatigue_level,
                    stress_level: wellnessFields.stress_level,
                    pain_level: wellnessFields.pain_level,
                    mood_level: wellnessFields.mood_level,
                    notes,
                }, { onConflict: 'player_id, log_date' })
                if (!wErr) success++; else errors++
            }

            // Insert RPE log if present
            if (rpe !== undefined) {
                await supabase.from('rpe_logs').upsert({
                    player_id: player.id,
                    organization_id: organizationId,
                    rpe,
                    notes,
                    created_at: log_date + 'T12:00:00',
                }, { onConflict: 'player_id, created_at' })
            }
        }

        setImportResult({ success, errors })
        setImporting(false)
        setStep('done')
        if (success > 0) onSuccess?.()
    }

    const downloadTemplate = () => {
        const csv = [
            'Jugador,Fecha,Sueño,Fatiga,Estrés,Dolor,Ánimo,RPE,Notas',
            'Juan García,2024-03-01,4,3,2,1,5,7,Buena sesión',
            'Carlos López,2024-03-01,3,4,3,2,4,6,Ligero dolor rodilla',
        ].join('\n')
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url; a.download = 'plantilla_wellness.csv'; a.click()
        URL.revokeObjectURL(url)
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-border">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center">
                            <Upload className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-lg font-black text-foreground">
                                Importar Wellness & RPE
                            </h2>
                            <p className="text-xs text-muted-foreground">CSV o Excel (guardado como CSV)</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-muted rounded-xl transition-colors">
                        <X className="w-5 h-5 text-muted-foreground" />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    {step === 'upload' && (
                        <div className="space-y-6">
                            {/* Drop zone */}
                            <div
                                onClick={() => fileRef.current?.click()}
                                className="border-2 border-dashed border-primary/30 rounded-2xl p-12 flex flex-col items-center gap-4 cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-all"
                            >
                                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                                    <FileText className="w-8 h-8 text-primary" />
                                </div>
                                <div className="text-center">
                                    <p className="font-black text-foreground">Seleccionar archivo CSV</p>
                                    <p className="text-sm text-muted-foreground mt-1">
                                        También puedes exportar Excel como CSV (.csv)
                                    </p>
                                </div>
                                <input
                                    ref={fileRef}
                                    type="file"
                                    accept=".csv,.txt"
                                    onChange={handleFileChange}
                                    className="hidden"
                                />
                            </div>

                            {/* Template download */}
                            <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-2xl border border-border">
                                <Download className="w-5 h-5 text-primary shrink-0" />
                                <div className="flex-1">
                                    <p className="text-sm font-black">Descargar plantilla</p>
                                    <p className="text-xs text-muted-foreground">CSV con el formato correcto de columnas</p>
                                </div>
                                <button
                                    onClick={downloadTemplate}
                                    className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-black hover:bg-primary/90 transition-all"
                                >
                                    Descargar
                                </button>
                            </div>

                            {/* Column guide */}
                            <div className="bg-muted/20 rounded-2xl p-4 border border-border">
                                <p className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-3">Columnas aceptadas</p>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    {[
                                        ['Jugador / Player', 'Nombre del jugador (texto)'],
                                        ['Fecha / Date', 'YYYY-MM-DD o DD/MM/YYYY'],
                                        ['Sueño / Sleep', '1–5 (1=mal, 5=excelente)'],
                                        ['Fatiga / Fatigue', '1–5 (1=muy fatigado, 5=fresco)'],
                                        ['Estrés / Stress', '1–5 (1=muy estresado, 5=relajado)'],
                                        ['Dolor / Pain', '1–5 (1=mucho dolor, 5=sin dolor)'],
                                        ['Ánimo / Mood', '1–5 (1=muy bajo, 5=excelente)'],
                                        ['RPE', '1–10 (esfuerzo percibido)'],
                                    ].map(([col, desc]) => (
                                        <div key={col} className="flex flex-col gap-0.5">
                                            <span className="font-black text-foreground">{col}</span>
                                            <span className="text-muted-foreground opacity-60">{desc}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 'preview' && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-black">
                                    {rows.length} filas detectadas en <span className="text-primary">{fileName}</span>
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {rows.filter(r => r.mapped).length} válidas · {rows.filter(r => !r.mapped).length} con errores
                                </p>
                            </div>

                            <div className="border border-border rounded-2xl overflow-hidden">
                                <div className="overflow-x-auto max-h-64">
                                    <table className="w-full text-xs">
                                        <thead className="bg-muted/50 sticky top-0">
                                            <tr>
                                                <th className="text-left px-3 py-2 font-black text-muted-foreground">Estado</th>
                                                <th className="text-left px-3 py-2 font-black text-muted-foreground">Jugador</th>
                                                <th className="text-left px-3 py-2 font-black text-muted-foreground">Fecha</th>
                                                <th className="text-left px-3 py-2 font-black text-muted-foreground">Datos</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rows.map((row, i) => (
                                                <tr key={i} className={`border-t border-border ${row.error ? 'bg-red-50 dark:bg-red-900/10' : ''}`}>
                                                    <td className="px-3 py-2">
                                                        {row.mapped
                                                            ? <Check className="w-4 h-4 text-emerald-500" />
                                                            : <AlertCircle className="w-4 h-4 text-red-500" />}
                                                    </td>
                                                    <td className="px-3 py-2 font-medium">{row.mapped?.player_name ?? row.raw[0] ?? '—'}</td>
                                                    <td className="px-3 py-2 text-muted-foreground">{row.mapped?.log_date ?? '—'}</td>
                                                    <td className="px-3 py-2 text-muted-foreground">
                                                        {row.error ?? (row.mapped
                                                            ? `RPE:${row.mapped.rpe ?? '—'} Sueño:${row.mapped.sleep_quality ?? '—'} Fatiga:${row.mapped.fatigue_level ?? '—'}`
                                                            : '—')}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 'done' && importResult && (
                        <div className="flex flex-col items-center gap-6 py-8">
                            <div className={`w-20 h-20 rounded-full flex items-center justify-center ${importResult.success > 0 ? 'bg-emerald-100' : 'bg-red-100'}`}>
                                {importResult.success > 0
                                    ? <Check className="w-10 h-10 text-emerald-500" />
                                    : <AlertCircle className="w-10 h-10 text-red-500" />}
                            </div>
                            <div className="text-center">
                                <p className="text-xl font-black">Importación completada</p>
                                <p className="text-muted-foreground mt-2">
                                    <span className="font-black text-emerald-500">{importResult.success} registros</span> importados correctamente
                                    {importResult.errors > 0 && (
                                        <> · <span className="font-black text-red-500">{importResult.errors} errores</span></>
                                    )}
                                </p>
                                {importResult.errors > 0 && (
                                    <p className="text-xs text-muted-foreground mt-2">
                                        Los errores suelen ocurrir cuando el nombre del jugador no coincide con la base de datos.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer buttons */}
                <div className="flex gap-3 p-6 border-t border-border">
                    {step === 'upload' && (
                        <button onClick={onClose} className="flex-1 px-4 py-3 border border-border rounded-xl text-sm font-bold text-muted-foreground hover:bg-muted transition-all">
                            Cancelar
                        </button>
                    )}
                    {step === 'preview' && (
                        <>
                            <button onClick={() => setStep('upload')} className="px-4 py-3 border border-border rounded-xl text-sm font-bold text-muted-foreground hover:bg-muted transition-all">
                                Atrás
                            </button>
                            <button
                                onClick={handleImport}
                                disabled={importing || rows.filter(r => r.mapped).length === 0}
                                className="flex-1 px-4 py-3 bg-primary text-white rounded-xl text-sm font-black hover:bg-primary/90 transition-all disabled:opacity-50"
                            >
                                {importing ? 'Importando...' : `Importar ${rows.filter(r => r.mapped).length} registros`}
                            </button>
                        </>
                    )}
                    {step === 'done' && (
                        <button onClick={onClose} className="flex-1 px-4 py-3 bg-primary text-white rounded-xl text-sm font-black hover:bg-primary/90 transition-all">
                            Cerrar
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
