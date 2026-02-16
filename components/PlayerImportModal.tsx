'use client'

import { useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { X, Upload, FileUp, AlertCircle, CheckCircle, Download, Loader2 } from 'lucide-react'
import Papa from 'papaparse'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

interface PlayerImportModalProps {
    onClose: () => void
    onSuccess: () => void
}

interface CSVRow {
    Nombre: string
    Posicion: string
    Dorsal: string
}

export default function PlayerImportModal({ onClose, onSuccess }: PlayerImportModalProps) {
    const supabase = createClient()
    const { organizationId } = useCurrentOrganization()
    const fileInputRef = useRef<HTMLInputElement>(null)

    const [file, setFile] = useState<File | null>(null)
    const [previewData, setPreviewData] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const [parseError, setParseError] = useState<string | null>(null)
    const [importing, setImporting] = useState(false)
    const [result, setResult] = useState<{ success: number, failed: number } | null>(null)

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (selectedFile) {
            processFile(selectedFile)
        }
    }

    const processFile = (file: File) => {
        setFile(file)
        setParseError(null)
        setResult(null)

        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                if (results.errors.length > 0) {
                    setParseError('Error al leer el archivo CSV. Asegúrate de que el formato es correcto.')
                    return
                }

                // Validate headers
                const headers = results.meta.fields || []
                const requiredHeaders = ['Nombre', 'Posicion', 'Dorsal']
                const missingHeaders = requiredHeaders.filter(h => !headers.includes(h))

                if (missingHeaders.length > 0) {
                    setParseError(`Faltan columnas requeridas: ${missingHeaders.join(', ')}`)
                    return
                }

                setPreviewData(results.data)
            },
            error: (error) => {
                setParseError(`Error al procesar el archivo: ${error.message}`)
            }
        })
    }

    const handleImport = async () => {
        if (!previewData.length || !organizationId) return

        setImporting(true)
        let successCount = 0
        let failedCount = 0

        try {
            // Process in batches
            const playersToInsert = previewData.map((row: any) => ({
                name: row.Nombre?.trim(),
                position: row.Posicion?.trim(),
                number: parseInt(row.Dorsal) || null,
                organization_id: organizationId,
                status: 'disponible',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })).filter(p => p.name) // Ensure name exists

            // Insert directly to Supabase
            // We do this one by one or in small batches to handle errors individually if needed, 
            // but for speed we'll try a single batch first. If it fails, we might need robust error handling.
            // For a simple import, let's try batch insert.

            const { error } = await supabase
                .from('players')
                .insert(playersToInsert)

            if (error) {
                console.error('Batch insert error:', error)
                throw new Error('Error al insertar jugadores en la base de datos.')
            }

            successCount = playersToInsert.length
            setResult({ success: successCount, failed: 0 })

            // Wait a bit to show success state before closing or letting user close
            setTimeout(() => {
                onSuccess()
            }, 2000)

        } catch (error) {
            console.error('Import error:', error)
            setParseError('Ocurrió un error al guardar los datos. Inténtalo de nuevo.')
        } finally {
            setImporting(false)
        }
    }

    const downloadTemplate = () => {
        const csvContent = "data:text/csv;charset=utf-8,Nombre,Posicion,Dorsal\nLionel Messi,Delantero,10\nCristiano Ronaldo,Delantero,7"
        const encodedUri = encodeURI(csvContent)
        const link = document.createElement("a")
        link.setAttribute("href", encodedUri)
        link.setAttribute("download", "plantilla_jugadores_medsoccer.csv")
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-zinc-900 w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">

                {/* Header */}
                <div className="p-6 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Importar Jugadores</h2>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Sube un archivo CSV para añadir múltiples jugadores a la vez.</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-full transition-colors"
                    >
                        <X className="w-5 h-5 text-gray-500" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto flex-1">

                    {!result ? (
                        <div className="space-y-6">
                            {/* Step 1: Download Template */}
                            <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-xl p-4 flex items-start gap-4">
                                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg shrink-0">
                                    <Download className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                </div>
                                <div>
                                    <h3 className="font-semibold text-blue-900 dark:text-blue-100 text-sm">1. Descarga la plantilla</h3>
                                    <p className="text-sm text-blue-700 dark:text-blue-300 mt-1 mb-3">
                                        Usa nuestro formato CSV para asegurar que los datos se importen correctamente.
                                    </p>
                                    <button
                                        onClick={downloadTemplate}
                                        className="text-xs font-bold bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 px-3 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                                    >
                                        Descargar CSV de ejemplo
                                    </button>
                                </div>
                            </div>

                            {/* Step 2: Upload */}
                            <div>
                                <h3 className="font-semibold text-gray-900 dark:text-white mb-3 text-sm flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-xs">2</span>
                                    Sube tu archivo
                                </h3>

                                {!file ? (
                                    <div
                                        onClick={() => fileInputRef.current?.click()}
                                        className="border-2 border-dashed border-gray-300 dark:border-zinc-700 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary hover:bg-primary/5 transition-all group"
                                    >
                                        <div className="w-12 h-12 bg-gray-100 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                                            <Upload className="w-6 h-6 text-gray-400 group-hover:text-primary" />
                                        </div>
                                        <p className="font-medium text-gray-900 dark:text-white">Haz clic para seleccionar archivo</p>
                                        <p className="text-xs text-gray-500 mt-1">Soporta archivos .csv</p>
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            onChange={handleFileChange}
                                            accept=".csv"
                                            className="hidden"
                                        />
                                    </div>
                                ) : (
                                    <div className="border border-gray-200 dark:border-zinc-800 rounded-xl p-4 flex items-center justify-between bg-gray-50 dark:bg-zinc-900/50">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                                                <FileUp className="w-5 h-5 text-green-600 dark:text-green-400" />
                                            </div>
                                            <div>
                                                <p className="font-medium text-sm text-gray-900 dark:text-white">{file.name}</p>
                                                <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB • {previewData.length} jugadores detectados</p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => { setFile(null); setPreviewData([]); setParseError(null); }}
                                            className="text-gray-400 hover:text-red-500 transition-colors"
                                        >
                                            <X className="w-5 h-5" />
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Error Message */}
                            {parseError && (
                                <div className="bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/30 text-red-600 dark:text-red-400 p-4 rounded-xl flex items-start gap-3 text-sm">
                                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                                    <p>{parseError}</p>
                                </div>
                            )}

                            {/* Preview Table */}
                            {previewData.length > 0 && !parseError && (
                                <div>
                                    <h3 className="font-semibold text-gray-900 dark:text-white mb-3 text-sm">Vista Previa ({previewData.length})</h3>
                                    <div className="border border-gray-200 dark:border-zinc-800 rounded-xl overflow-hidden max-h-[200px] overflow-y-auto">
                                        <table className="w-full text-sm text-left">
                                            <thead className="bg-gray-50 dark:bg-zinc-900 text-gray-500 font-medium text-xs uppercase tracking-wider sticky top-0">
                                                <tr>
                                                    <th className="px-4 py-2">Nombre</th>
                                                    <th className="px-4 py-2">Posición</th>
                                                    <th className="px-4 py-2">Dorsal</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
                                                {previewData.slice(0, 50).map((row: any, i) => (
                                                    <tr key={i} className="hover:bg-gray-50 dark:hover:bg-zinc-900/50">
                                                        <td className="px-4 py-2 text-gray-900 dark:text-white font-medium">{row.Nombre}</td>
                                                        <td className="px-4 py-2 text-gray-500">{row.Posicion}</td>
                                                        <td className="px-4 py-2 text-gray-500 font-mono">{row.Dorsal}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                        {previewData.length > 50 && (
                                            <div className="text-center py-2 text-xs text-gray-400 italic bg-gray-50 dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-800">
                                                ...y {previewData.length - 50} más
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full py-12 text-center animate-fade-in">
                            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4 text-green-600 dark:text-green-400">
                                <CheckCircle className="w-8 h-8" />
                            </div>
                            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">¡Importación Exitosa!</h3>
                            <p className="text-gray-500 max-w-xs mx-auto">
                                Se han añadido correctamente {result.success} jugadores a la base de datos.
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                {!result && (
                    <div className="p-6 border-t border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-900 flex justify-end gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-bold text-gray-600 hover:text-gray-900 hover:bg-gray-200/50 rounded-xl transition-colors"
                            disabled={importing}
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={handleImport}
                            disabled={!file || !!parseError || importing || previewData.length === 0}
                            className="px-6 py-2 bg-primary text-white text-sm font-bold rounded-xl shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none transition-all flex items-center gap-2"
                        >
                            {importing ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Importando...
                                </>
                            ) : (
                                'Importar Jugadores'
                            )}
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}
