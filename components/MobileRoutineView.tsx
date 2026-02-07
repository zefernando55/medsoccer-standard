'use client'

import { X, Play, Clock, Dumbbell } from 'lucide-react'

interface Exercise {
    id: string
    name: string
    sets: number
    reps: number | string
    rest?: string
    notes?: string
    video_url?: string
}

interface MobileRoutineViewProps {
    session: any
    onClose: () => void
}

export default function MobileRoutineView({ session, onClose }: MobileRoutineViewProps) {
    const exercises = (() => {
        try {
            return typeof session.exercises === 'string' ? JSON.parse(session.exercises) : session.exercises || []
        } catch (e) { return [] }
    })()

    return (
        <div className="fixed inset-0 z-[100] bg-zinc-950 flex flex-col animate-fade-in md:hidden">
            {/* Header */}
            <div className="p-6 pt-12 bg-zinc-900 text-white flex justify-between items-center border-b border-zinc-800">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary rounded-xl">
                        <Dumbbell className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h3 className="font-bold text-lg">Tu Rutina</h3>
                        <p className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">
                            {session.objective || 'Prevención'}
                        </p>
                    </div>
                </div>
                <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-full transition-all">
                    <X className="w-6 h-6" />
                </button>
            </div>

            {/* Exercise List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                {exercises.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
                        <Dumbbell className="w-16 h-16 text-zinc-800" />
                        <p className="text-zinc-500 font-medium">No hay ejercicios asignados.</p>
                    </div>
                ) : (
                    exercises.map((ex: any, idx: number) => (
                        <div key={idx} className="bg-zinc-900 rounded-3xl p-5 border border-zinc-800/50 shadow-sm flex gap-4">
                            {/* Number */}
                            <div className="flex-shrink-0 w-10 h-10 rounded-2xl bg-zinc-800 flex items-center justify-center text-xs font-black text-zinc-400">
                                {idx + 1}
                            </div>

                            {/* Info */}
                            <div className="flex-1 space-y-3">
                                <div>
                                    <h4 className="font-bold text-zinc-100">{ex.name}</h4>
                                    <div className="flex items-center gap-3 mt-1">
                                        <div className="flex items-center gap-1 text-[10px] font-black text-primary/50 uppercase">
                                            <span className="bg-primary/50/10 px-2 py-0.5 rounded-lg">{ex.sets} Series</span>
                                        </div>
                                        <div className="flex items-center gap-1 text-[10px] font-black text-emerald-500 uppercase">
                                            <span className="bg-emerald-500/10 px-2 py-0.5 rounded-lg">{ex.reps} Reps</span>
                                        </div>
                                    </div>
                                </div>

                                {ex.notes && (
                                    <p className="text-xs text-zinc-500 font-medium bg-zinc-800/50 p-3 rounded-xl border border-zinc-700/30">
                                        {ex.notes}
                                    </p>
                                )}

                                {ex.video_url && (
                                    <button className="flex items-center gap-2 text-[10px] font-black text-zinc-300 bg-zinc-800 hover:bg-zinc-700 px-4 py-2 rounded-xl transition-all">
                                        <Play className="w-3 h-3 fill-current" />
                                        Ver Vídeo
                                    </button>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Footer */}
            <div className="p-8 pb-12 bg-zinc-900 border-t border-zinc-800 shrink-0">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-zinc-400">
                        <Clock className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">{session.duration_minutes || 45} min</span>
                    </div>
                    <div className="flex items-center gap-2 text-zinc-400">
                        <Dumbbell className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">{exercises.length} Ejercicios</span>
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="w-full bg-zinc-100 text-zinc-900 py-5 rounded-[2rem] text-lg font-black hover:scale-[1.02] active:scale-[0.98] transition-all"
                >
                    Finalizar Sesión
                </button>
            </div>
        </div>
    )
}
