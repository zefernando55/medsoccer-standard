
'use client'

import { useState } from 'react'
import { Upload, X, FileJson, FileSpreadsheet, AlertCircle } from 'lucide-react'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import { importVALDData } from '@/lib/vald/import'

interface VALDImportProps {
    organizationId: string
    onImportSuccess?: () => void
}

export default function VALDImport({ organizationId, onImportSuccess }: VALDImportProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [isUploading, setIsUploading] = useState(false)
    const [result, setResult] = useState<{ count: number; errors: string[] } | null>(null)
    const [deviceType, setDeviceType] = useState<'Dynamo' | 'ForceDecks'>('Dynamo')

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setIsUploading(true)
        setResult(null)

        try {
            let data: any[] = []

            if (file.name.endsWith('.csv')) {
                const text = await file.text()
                const parsed = Papa.parse(text, { header: true, skipEmptyLines: true })
                data = parsed.data
            } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
                const buffer = await file.arrayBuffer()
                const workbook = XLSX.read(buffer)
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
                data = XLSX.utils.sheet_to_json(firstSheet)
            }

            if (data.length > 0) {
                // Asegurar que pasamos solo objetos planos a la Server Function
                const serializedData = JSON.parse(JSON.stringify(data))
                const importRes = await importVALDData(organizationId, serializedData, deviceType)
                setResult({ count: importRes.count, errors: importRes.errors })
                if (importRes.count > 0 && onImportSuccess) {
                    onImportSuccess()
                }
            } else {
                setResult({ count: 0, errors: ['El archivo está vacío o no tiene el formato correcto.'] })
            }
        } catch (err: any) {
            setResult({ count: 0, errors: [`Error procesando archivo: ${err.message}`] })
        } finally {
            setIsUploading(false)
        }
    }

    return (
        <>
            <button
                onClick={() => setIsOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-xl hover:bg-slate-700 transition-colors shadow-lg shadow-slate-900/10"
            >
                <Upload className="w-4 h-4" />
                <span>Importar CSV/Excel</span>
            </button>

            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-[32px] w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b flex justify-between items-center bg-slate-50">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900">Importar Datos VALD</h2>
                                <p className="text-sm text-slate-500">Sube tus archivos CSV o Excel extraídos de la plataforma</p>
                            </div>
                            <button onClick={() => { setIsOpen(false); setResult(null); }} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                                <X className="w-6 h-6 text-slate-500" />
                            </button>
                        </div>

                        <div className="p-8 space-y-6">
                            <div className="flex gap-4">
                                <button
                                    onClick={() => setDeviceType('Dynamo')}
                                    className={`flex-1 p-4 rounded-2xl border-2 transition-all ${deviceType === 'Dynamo' ? 'border-slate-800 bg-slate-50 shadow-inner' : 'border-slate-100 opacity-60'}`}
                                >
                                    <div className="font-bold">DynaMo</div>
                                    <div className="text-xs text-slate-500">Fuerza y movilidad</div>
                                </button>
                                <button
                                    onClick={() => setDeviceType('ForceDecks')}
                                    className={`flex-1 p-4 rounded-2xl border-2 transition-all ${deviceType === 'ForceDecks' ? 'border-orange-500 bg-orange-50 shadow-inner' : 'border-slate-100 opacity-60'}`}
                                >
                                    <div className="font-bold text-orange-600">ForceDecks</div>
                                    <div className="text-xs text-slate-500">Saltos y plataformas</div>
                                </button>
                            </div>

                            <label className="block">
                                <div className={`relative group cursor-pointer border-2 border-dashed rounded-[24px] p-12 text-center transition-all ${isUploading ? 'bg-slate-50 border-slate-200' : 'hover:bg-slate-50 border-slate-300 hover:border-slate-400'}`}>
                                    <input
                                        type="file"
                                        accept=".csv,.xlsx,.xls"
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                        onChange={handleFileUpload}
                                        disabled={isUploading}
                                    />

                                    {isUploading ? (
                                        <div className="space-y-4">
                                            <div className="w-12 h-12 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin mx-auto" />
                                            <p className="font-medium text-slate-900 text-lg">Procesando y agregando datos...</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
                                                <FileSpreadsheet className="w-8 h-8 text-slate-600" />
                                            </div>
                                            <div>
                                                <p className="text-lg font-bold text-slate-900">Haz clic para seleccionar o arrastra</p>
                                                <p className="text-sm text-slate-500">CSV, XLSX o XLS de VALD Hub</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </label>

                            {result && (
                                <div className={`p-6 rounded-2xl border-2 ${result.errors.length > 0 ? 'bg-red-50 border-red-100' : 'bg-green-50 border-green-100'}`}>
                                    <div className="flex items-start gap-4">
                                        {result.errors.length > 0 ? (
                                            <AlertCircle className="w-6 h-6 text-red-500 shrink-0" />
                                        ) : (
                                            <FileJson className="w-6 h-6 text-green-500 shrink-0" />
                                        )}
                                        <div className="space-y-2">
                                            <p className={`font-bold ${result.errors.length > 0 ? 'text-red-900' : 'text-green-900'}`}>
                                                {result.count > 0 ? `¡Importación completada! ${result.count} registros procesados.` : 'Error en la importación'}
                                            </p>
                                            {result.errors.length > 0 && (
                                                <ul className="text-sm text-red-700 list-disc list-inside space-y-1">
                                                    {result.errors.slice(0, 5).map((err, i) => (
                                                        <li key={i}>{err}</li>
                                                    ))}
                                                    {result.errors.length > 5 && <li>Y {result.errors.length - 5} errores más...</li>}
                                                </ul>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-6 bg-slate-50 border-t flex justify-end">
                            <button
                                onClick={() => { setIsOpen(false); setResult(null); }}
                                className="px-6 py-2 bg-white border font-bold text-slate-700 rounded-xl hover:bg-slate-100 transition-colors"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}
