'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, Plus, Activity, Target, Zap, TrendingUp, Heart, Scale } from 'lucide-react'

interface PlayerAssessmentsDashboardProps {
    player: any
    fieldTests: any[]
    strengthTests: any[]
    sprintKinematics: any[]
    jumpTests: any[]
    mobilityTests: any[]
    bodyComposition: any[]
}

export default function PlayerAssessmentsDashboard({
    player,
    fieldTests,
    strengthTests,
    sprintKinematics,
    jumpTests,
    mobilityTests,
    bodyComposition
}: PlayerAssessmentsDashboardProps) {
    const [selectedHistory, setSelectedHistory] = useState<{ type: string, data: any[] } | null>(null)

    // Obtener la valoración más reciente de cada tipo
    const latestField = fieldTests[0]
    const latestStrength = strengthTests[0]
    const latestSprint = sprintKinematics[0]
    const latestJump = jumpTests[0]
    const latestMobility = mobilityTests[0]
    const latestBody = bodyComposition[0]

    return (
        <div className="space-y-6 pb-12 animate-fade-in">
            {/* Header */}
            <div className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground p-6 rounded-[2rem] shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-32 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16"></div>

                <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link
                            href="/assessments"
                            className="w-12 h-12 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-2xl transition-all"
                        >
                            <ArrowLeft className="w-6 h-6" />
                        </Link>

                        <div className="w-16 h-16 rounded-full bg-white/10 overflow-hidden relative shadow-lg">
                            {player.photo_url ? (
                                <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                            ) : (
                                <div className="flex items-center justify-center h-full text-2xl font-bold">
                                    {player.name.charAt(0)}
                                </div>
                            )}
                        </div>

                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-foreground/60 mb-1">
                                Valoraciones Físicas
                            </p>
                            <h1 className="text-2xl font-black tracking-tight">
                                {player.number && `#${player.number} - `}{player.name}
                            </h1>
                            <p className="text-sm text-primary-foreground/80 font-medium">{player.position}</p>
                        </div>
                    </div>

                    <Link
                        href="/assessments/new"
                        className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-6 py-3 rounded-xl transition-all shadow-lg hover:shadow-xl font-semibold backdrop-blur-sm border border-white/20"
                    >
                        <Plus className="w-5 h-5" />
                        Nueva Valoración
                    </Link>
                </div>
            </div>

            {/* Grid de Tarjetas de Valoraciones */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Tarjeta: Pruebas de Campo */}
                {latestField && (
                    <div className="card bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 p-6 rounded-2xl shadow-lg border-2 border-blue-200 dark:border-blue-800">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Activity className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                                <h3 className="text-lg font-black text-blue-900 dark:text-blue-100">Pruebas de Campo</h3>
                            </div>
                            <button
                                onClick={() => setSelectedHistory({ type: 'field', data: fieldTests })}
                                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                            >
                                Ver Historial
                            </button>
                        </div>
                        <p className="text-xs text-blue-700 dark:text-blue-300 mb-4">
                            {new Date(latestField.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            {latestField.sprint_10m && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-blue-700 dark:text-blue-300">10m</span>
                                    <span className="text-lg font-black text-blue-900 dark:text-blue-100">{Number(latestField.sprint_10m).toFixed(2)}s</span>
                                </div>
                            )}
                            {latestField.sprint_20m && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-blue-700 dark:text-blue-300">20m</span>
                                    <span className="text-lg font-black text-blue-900 dark:text-blue-100">{Number(latestField.sprint_20m).toFixed(2)}s</span>
                                </div>
                            )}
                            {latestField.sprint_30m && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-blue-700 dark:text-blue-300">30m</span>
                                    <span className="text-lg font-black text-blue-900 dark:text-blue-100">{Number(latestField.sprint_30m).toFixed(2)}s</span>
                                </div>
                            )}
                            {latestField.yo_yo_ir1_distance && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-blue-700 dark:text-blue-300">Yo-Yo IR1</span>
                                    <span className="text-lg font-black text-blue-900 dark:text-blue-100">{Number(latestField.yo_yo_ir1_distance).toFixed(0)}m</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Tarjeta: Fuerza General */}
                {latestStrength && (
                    <div className="card bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950 dark:to-purple-900 p-6 rounded-2xl shadow-lg border-2 border-purple-200 dark:border-purple-800">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Target className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                                <h3 className="text-lg font-black text-purple-900 dark:text-purple-100">Fuerza General</h3>
                            </div>
                            <button
                                onClick={() => setSelectedHistory({ type: 'strength', data: strengthTests })}
                                className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline"
                            >
                                Ver Historial
                            </button>
                        </div>
                        <p className="text-xs text-purple-700 dark:text-purple-300 mb-4">
                            {new Date(latestStrength.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            {latestStrength.squat_1rm && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-purple-700 dark:text-purple-300">Squat 1RM</span>
                                    <span className="text-lg font-black text-purple-900 dark:text-purple-100">{Number(latestStrength.squat_1rm).toFixed(0)}kg</span>
                                </div>
                            )}
                            {latestStrength.bench_press_1rm && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-purple-700 dark:text-purple-300">Bench Press 1RM</span>
                                    <span className="text-lg font-black text-purple-900 dark:text-purple-100">{Number(latestStrength.bench_press_1rm).toFixed(0)}kg</span>
                                </div>
                            )}
                            {latestStrength.deadlift_1rm && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-purple-700 dark:text-purple-300">Deadlift 1RM</span>
                                    <span className="text-lg font-black text-purple-900 dark:text-purple-100">{Number(latestStrength.deadlift_1rm).toFixed(0)}kg</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Tarjeta: Cinemática de Sprint */}
                {latestSprint && (
                    <div className="card bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950 dark:to-orange-900 p-6 rounded-2xl shadow-lg border-2 border-orange-200 dark:border-orange-800">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Zap className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                                <h3 className="text-lg font-black text-orange-900 dark:text-orange-100">Cinemática Sprint</h3>
                            </div>
                            <button
                                onClick={() => setSelectedHistory({ type: 'sprint', data: sprintKinematics })}
                                className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline"
                            >
                                Ver Historial
                            </button>
                        </div>
                        <p className="text-xs text-orange-700 dark:text-orange-300 mb-4">
                            {new Date(latestSprint.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                                <div className="text-center p-2 bg-orange-100 dark:bg-orange-900/50 rounded-lg">
                                    <p className="text-xs text-orange-700 dark:text-orange-300">Izq</p>
                                    <p className="text-sm font-black text-orange-900 dark:text-orange-100">
                                        {latestSprint.butt_kicking_left ? `${Number(latestSprint.butt_kicking_left).toFixed(1)}°` : '-'}
                                    </p>
                                </div>
                                <div className="text-center p-2 bg-orange-100 dark:bg-orange-900/50 rounded-lg">
                                    <p className="text-xs text-orange-700 dark:text-orange-300">Der</p>
                                    <p className="text-sm font-black text-orange-900 dark:text-orange-100">
                                        {latestSprint.butt_kicking_right ? `${Number(latestSprint.butt_kicking_right).toFixed(1)}°` : '-'}
                                    </p>
                                </div>
                            </div>
                            <p className="text-xs text-center text-orange-700 dark:text-orange-300">Butt Kicking</p>
                        </div>
                    </div>
                )}

                {/* Tarjeta: Pruebas de Salto */}
                {latestJump && (
                    <div className="card bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950 dark:to-emerald-900 p-6 rounded-2xl shadow-lg border-2 border-emerald-200 dark:border-emerald-800">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <TrendingUp className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                                <h3 className="text-lg font-black text-emerald-900 dark:text-emerald-100">Pruebas de Salto</h3>
                            </div>
                            <button
                                onClick={() => setSelectedHistory({ type: 'jump', data: jumpTests })}
                                className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                            >
                                Ver Historial
                            </button>
                        </div>
                        <p className="text-xs text-emerald-700 dark:text-emerald-300 mb-4">
                            {new Date(latestJump.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            {latestJump.cmj_height && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-emerald-700 dark:text-emerald-300">CMJ</span>
                                    <span className="text-lg font-black text-emerald-900 dark:text-emerald-100">{Number(latestJump.cmj_height).toFixed(1)}cm</span>
                                </div>
                            )}
                            {latestJump.sj_height && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-emerald-700 dark:text-emerald-300">SJ</span>
                                    <span className="text-lg font-black text-emerald-900 dark:text-emerald-100">{Number(latestJump.sj_height).toFixed(1)}cm</span>
                                </div>
                            )}
                            {latestJump.dj_height && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-emerald-700 dark:text-emerald-300">DJ</span>
                                    <span className="text-lg font-black text-emerald-900 dark:text-emerald-100">{Number(latestJump.dj_height).toFixed(1)}cm</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Tarjeta: Movilidad */}
                {latestMobility && (
                    <div className="card bg-gradient-to-br from-pink-50 to-pink-100 dark:from-pink-950 dark:to-pink-900 p-6 rounded-2xl shadow-lg border-2 border-pink-200 dark:border-pink-800">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Heart className="w-6 h-6 text-pink-600 dark:text-pink-400" />
                                <h3 className="text-lg font-black text-pink-900 dark:text-pink-100">Movilidad</h3>
                            </div>
                            <button
                                onClick={() => setSelectedHistory({ type: 'mobility', data: mobilityTests })}
                                className="text-xs font-bold text-pink-600 dark:text-pink-400 hover:underline"
                            >
                                Ver Historial
                            </button>
                        </div>
                        <p className="text-xs text-pink-700 dark:text-pink-300 mb-4">
                            {new Date(latestMobility.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            {latestMobility.hip_flexion_left && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-pink-700 dark:text-pink-300">Flexión Cadera</span>
                                    <span className="text-lg font-black text-pink-900 dark:text-pink-100">{Number(latestMobility.hip_flexion_left).toFixed(0)}°</span>
                                </div>
                            )}
                            {latestMobility.ankle_dorsiflexion_left && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-pink-700 dark:text-pink-300">Dorsiflexión</span>
                                    <span className="text-lg font-black text-pink-900 dark:text-pink-100">{Number(latestMobility.ankle_dorsiflexion_left).toFixed(0)}°</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Tarjeta: Composición Corporal */}
                {latestBody && (
                    <div className="card bg-gradient-to-br from-cyan-50 to-cyan-100 dark:from-cyan-950 dark:to-cyan-900 p-6 rounded-2xl shadow-lg border-2 border-cyan-200 dark:border-cyan-800">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Scale className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
                                <h3 className="text-lg font-black text-cyan-900 dark:text-cyan-100">Composición Corporal</h3>
                            </div>
                            <button
                                onClick={() => setSelectedHistory({ type: 'body', data: bodyComposition })}
                                className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline"
                            >
                                Ver Historial
                            </button>
                        </div>
                        <p className="text-xs text-cyan-700 dark:text-cyan-300 mb-4">
                            {new Date(latestBody.assessment_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        <div className="space-y-2">
                            {latestBody.weight && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-cyan-700 dark:text-cyan-300">Peso</span>
                                    <span className="text-lg font-black text-cyan-900 dark:text-cyan-100">{Number(latestBody.weight).toFixed(1)}kg</span>
                                </div>
                            )}
                            {latestBody.body_fat_percentage && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-cyan-700 dark:text-cyan-300">% Grasa</span>
                                    <span className="text-lg font-black text-cyan-900 dark:text-cyan-100">{Number(latestBody.body_fat_percentage).toFixed(1)}%</span>
                                </div>
                            )}
                            {latestBody.muscle_mass && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-cyan-700 dark:text-cyan-300">Masa Muscular</span>
                                    <span className="text-lg font-black text-cyan-900 dark:text-cyan-100">{Number(latestBody.muscle_mass).toFixed(1)}kg</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Mensaje si no hay valoraciones */}
            {!latestField && !latestStrength && !latestSprint && !latestJump && !latestMobility && !latestBody && (
                <div className="text-center py-20">
                    <Activity className="w-16 h-16 mx-auto mb-4 opacity-20" />
                    <p className="text-xl font-bold text-muted-foreground mb-2">No hay valoraciones registradas</p>
                    <p className="text-muted-foreground mb-6">Crea la primera valoración para este jugador</p>
                    <Link
                        href="/assessments/new"
                        className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 rounded-xl transition-all shadow-lg font-semibold"
                    >
                        <Plus className="w-5 h-5" />
                        Nueva Valoración
                    </Link>
                </div>
            )}

            {/* Modal de Historial (simplificado por ahora) */}
            {selectedHistory && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedHistory(null)}>
                    <div className="bg-card p-6 rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                        <h3 className="text-xl font-black mb-4">Historial de Valoraciones</h3>
                        <div className="space-y-2">
                            {selectedHistory.data.map((item, idx) => (
                                <div key={idx} className="p-4 bg-muted rounded-xl">
                                    <p className="font-bold">{new Date(item.assessment_date).toLocaleDateString('es-ES')}</p>
                                </div>
                            ))}
                        </div>
                        <button
                            onClick={() => setSelectedHistory(null)}
                            className="mt-4 w-full bg-primary text-primary-foreground py-2 rounded-xl font-bold"
                        >
                            Cerrar
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
