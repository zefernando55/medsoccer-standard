import { Loader2 } from 'lucide-react'

export default function DashboardLoading() {
    return (
        <div className="fixed inset-0 bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center z-[9999]">
            <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
                <div className="flex flex-col items-center gap-1">
                    <p className="text-xs font-black uppercase tracking-[0.3em] text-blue-600/40">Medsoccer Pro</p>
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Cargando Entorno Seguro</p>
                </div>
            </div>
        </div>
    )
}
