'use client'

import { AlertTriangle, Bug } from "lucide-react"
import * as Sentry from "@sentry/nextjs"
import { useEffect, useState } from "react"

export default function SentryTestPage() {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) return null;

    return (
        <div className="p-8 space-y-8">
            <div>
                <h1 className="text-3xl font-black text-slate-900 dark:text-white flex items-center gap-3">
                    <span className="bg-blue-600 text-white p-2 rounded-xl">
                        <Bug className="w-8 h-8" />
                    </span>
                    Laboratorio de Sentry
                </h1>
                <p className="text-slate-500 mt-2 max-w-2xl">
                    Esta página permite verificar la integridad del monitoreo de MedSoccer Pro. 
                    Los errores provocados aquí se enviarán directamente a tu panel de Sentry.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-zinc-900 p-8 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none transition-all hover:border-blue-500/50 group">
                    <div className="w-12 h-12 bg-red-50 dark:bg-red-950/30 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <Bug className="w-6 h-6 text-red-600" />
                    </div>
                    <h2 className="text-xl font-bold mb-3">Error de Cliente</h2>
                    <p className="text-sm text-slate-500 mb-8 leading-relaxed">
                        Simula un fallo inesperado en el navegador del usuario. Ideal para probar las alertas de UI y Replays.
                    </p>
                    <button
                        onClick={() => {
                            const error = new Error("Sentry Manual Test Error: " + new Date().toLocaleTimeString());
                            Sentry.captureException(error);
                            alert("¡Fallo enviado a Sentry! Revisa tu dashboard.");
                            throw error;
                        }}
                        className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-4 rounded-2xl transition-all active:scale-[0.98] shadow-lg shadow-red-200 dark:shadow-none"
                    >
                        Producir Error de Cliente
                    </button>
                </div>

                <div className="bg-white dark:bg-zinc-900 p-8 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none transition-all hover:border-amber-500/50 group">
                    <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/30 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <AlertTriangle className="w-6 h-6 text-amber-600" />
                    </div>
                    <h2 className="text-xl font-bold mb-3">Error de Servidor</h2>
                    <p className="text-sm text-slate-500 mb-8 leading-relaxed">
                        Próximamente: Integración con Server Actions para capturar fallos en la lógica de negocio y base de datos.
                    </p>
                    <button
                        disabled
                        className="w-full bg-slate-100 dark:bg-zinc-800 text-slate-400 font-bold py-4 rounded-2xl cursor-not-allowed border border-slate-200 dark:border-zinc-700"
                    >
                        Prueba en Servidor (Próximamente)
                    </button>
                </div>
            </div>
            
            <div className="bg-blue-50 dark:bg-blue-950/20 p-6 rounded-2xl border border-blue-100 dark:border-blue-900/50">
                <p className="text-sm text-blue-700 dark:text-blue-300 flex items-center gap-2">
                    <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></span>
                    <strong>Estado del Sistema:</strong> Monitoreo activo vinculado al dashboard <em>medsoccerpro</em>.
                </p>
            </div>
        </div>
    )
}
