'use client'

import { useState } from 'react'
import { Zap, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { syncVALDPerformance } from '@/app/actions/vald-sync'

interface SyncButtonProps {
    organizationId: string
    onSuccess?: () => void
}

export default function SyncButton({ organizationId, onSuccess }: SyncButtonProps) {
    const [isLoading, setIsLoading] = useState(false)
    const [result, setResult] = useState<{ success: boolean; message: string } | null>(null)

    const handleSync = async () => {
        setIsLoading(true)
        setResult(null)

        try {
            const res = await syncVALDPerformance(organizationId)

            if (res.success) {
                setResult({ success: true, message: res.message || 'Sincronización exitosa' })
                if (onSuccess) onSuccess()
            } else {
                setResult({ success: false, message: res.error || 'Ocurrió un error inesperado' })
            }
        } catch (error: any) {
            setResult({ success: false, message: error.message || 'Error de conexión' })
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="flex flex-col gap-4 w-full max-w-md">
            <button
                onClick={handleSync}
                disabled={isLoading}
                className={`
                    flex items-center justify-center gap-3 px-8 py-4 rounded-2xl font-bold transition-all duration-300 shadow-lg
                    ${isLoading
                        ? 'bg-slate-700 text-slate-300 cursor-not-allowed'
                        : 'bg-[#0056b3] hover:bg-[#004494] text-white active:scale-95'
                    }
                `}
            >
                {isLoading ? (
                    <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Sincronizando con VALD...</span>
                    </>
                ) : (
                    <>
                        <Zap className="w-5 h-5 fill-current" />
                        <span>Sincronizar VALD Performance</span>
                    </>
                )}
            </button>

            {result && (
                <div
                    className={`
                        p-4 rounded-2xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-300
                        ${result.success
                            ? 'bg-emerald-50 border border-emerald-100 text-emerald-800'
                            : 'bg-red-50 border border-red-100 text-red-800'
                        }
                    `}
                >
                    {result.success ? (
                        <CheckCircle2 className="w-5 h-5 mt-0.5 flex-shrink-0" />
                    ) : (
                        <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                    )}
                    <div>
                        <p className="font-bold text-sm">
                            {result.success ? '¡Completado!' : 'Atención'}
                        </p>
                        <p className="text-sm opacity-90">{result.message}</p>
                    </div>
                </div>
            )}
        </div>
    )
}
