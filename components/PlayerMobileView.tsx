'use client'

import { useState, useEffect } from 'react'
import {
    Activity,
    Dumbbell,
    AlertTriangle,
    Check,
    Clock,
    Calendar as CalendarIcon,
    ChevronRight,
    Stethoscope,
    ArrowRight,
    X
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import MobileNav from './MobileNav'
import WellnessQuiz from './WellnessQuiz'
import MobileRoutineView from './MobileRoutineView'
import MobileCalendar from './MobileCalendar'
import MobileProfile from './MobileProfile'
import PlayerActionButtons from './PlayerActionButtons' // Reusing some logic but UI will be custom
import { useRouter } from 'next/navigation'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface PlayerMobileViewProps {
    player: any
    initialSessions: any[]
    initialTreatments: any[]
    initialWellness?: any
    initialRpe?: any
    activeInjury?: any
    yesterdayLoad?: number
    yesterdayDuration?: number
    weeklySessions?: any[]
    weeklyTreatments?: any[]
    recentRpe?: any[]
    recentGps?: any[]
}

export default function PlayerMobileView({
    player,
    initialSessions,
    initialTreatments,
    initialWellness,
    activeInjury,
    yesterdayLoad = 0,
    yesterdayDuration = 0,
    weeklySessions = [],
    weeklyTreatments = [],
    recentRpe = [],
    recentGps = []
}: PlayerMobileViewProps) {
    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()

    const [activeTab, setActiveTab] = useState<'hoy' | 'calendario' | 'perfil'>('hoy')
    const [showWellness, setShowWellness] = useState(false)
    const [showRpe, setShowRpe] = useState(false)
    const [showIncident, setShowIncident] = useState(false)
    const [showRoutine, setShowRoutine] = useState<any>(null)
    const [wellnessDone, setWellnessDone] = useState(!!initialWellness)
    const [todaySessions, setTodaySessions] = useState(initialSessions)
    const [todayTreatments, setTodayTreatments] = useState(initialTreatments)
    const [submitting, setSubmitting] = useState(false)
    const [isMounted, setIsMounted] = useState(false)

    useEffect(() => {
        setIsMounted(true)
    }, [])

    // Form Data States
    const [rpeData, setRpeData] = useState({ value: 5, notes: '', duration: 90, time: '10:00', sessionId: '' })
    const [incidentData, setIncidentData] = useState({ type: 'discomfort', description: '' })

    const isInjured = !!activeInjury

    // Handlers
    const handleWellnessSubmit = async (wellnessData: any) => {
        setSubmitting(true)
        try {
            const { error } = await supabase.from('wellness_logs').upsert({
                player_id: player.id,
                sleep_quality: wellnessData.sleep,
                stress_level: wellnessData.stress,
                fatigue_level: wellnessData.fatigue,
                pain_level: wellnessData.pain,
                mood_level: wellnessData.mood,
                log_date: new Date().toLocaleDateString('en-CA'),
                organization_id: organizationId || player.organization_id
            }, { onConflict: 'player_id, log_date' })

            if (error) throw error
            setWellnessDone(true)
            setShowWellness(false)
            router.refresh()
        } catch (e) {
            alert('Error al guardar wellness')
        } finally {
            setSubmitting(false)
        }
    }

    const handleRpeSubmit = async () => {
        setSubmitting(true)
        try {
            if (rpeData.sessionId) {
                await supabase.from('sessions').update({
                    rpe: rpeData.value
                }).eq('id', rpeData.sessionId)
            } else {
                await supabase.from('rpe_logs').insert({
                    player_id: player.id,
                    rpe_value: rpeData.value,
                    notes: rpeData.notes,
                    session_duration: rpeData.duration,
                    session_time: rpeData.time,
                    organization_id: organizationId || player.organization_id
                })
            }
            setShowRpe(false)
            router.refresh()
        } catch (e) {
            alert('Error al guardar RPE')
        } finally {
            setSubmitting(false)
        }
    }

    const handleIncidentSubmit = async () => {
        setSubmitting(true)
        try {
            const titles: any = {
                'illness': 'Enfermedad',
                'injury': 'Lesión',
                'discomfort': 'Molestia',
                'treatment_request': 'Solicitud Tratamiento',
                'training_request': 'Solicitud Entrenamiento',
                'other': 'Otro'
            }

            await supabase.from('incidents').insert({
                player_id: player.id,
                type: incidentData.type,
                title: titles[incidentData.type] || 'Incidencia',
                description: incidentData.description,
                priority: incidentData.type === 'injury' || incidentData.type === 'illness' ? 'high' : 'medium',
                active: true,
                organization_id: organizationId || player.organization_id
            })
            setShowIncident(false)
            router.refresh()
        } catch (e) {
            alert('Error al registrar incidencia')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-zinc-950 pb-32 animate-fade-in relative">
            {activeTab === 'hoy' && (
                <>
                    {/* Top Bar / Profile */}
                    <header className="p-8 pt-12 flex justify-between items-start">
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground mb-1">
                                {isMounted ? new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) : '...'}
                            </p>
                            <h1 className="text-3xl font-black text-foreground tracking-tight">
                                ¡HOLA, {player.name.split(' ')[0].toUpperCase()}!
                            </h1>
                        </div>
                        <div className="w-14 h-14 rounded-3xl overflow-hidden border-2 border-white dark:border-zinc-800 shadow-xl">
                            {player.photo_url ? (
                                <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full bg-primary flex items-center justify-center text-white font-black text-xl">
                                    {player.name.charAt(0)}
                                </div>
                            )}
                        </div>
                    </header>

                    <main className="px-6 space-y-8">
                        {/* 1. Main Action: Wellness */}
                        <section>
                            <button
                                onClick={() => setShowWellness(true)}
                                className={`w-full p-8 rounded-[2.5rem] border transition-all duration-300 flex items-center justify-between group relative overflow-hidden shadow-sm
                                    ${wellnessDone
                                        ? 'bg-emerald-50 border-emerald-100 text-emerald-700 dark:bg-emerald-900/10 dark:border-emerald-800/30 dark:text-emerald-400'
                                        : 'bg-white border-gray-100 text-gray-900 dark:bg-zinc-900 dark:border-zinc-800 dark:text-white hover:border-primary/50/30'
                                    }
                                `}
                            >
                                <div className="flex items-center gap-5">
                                    <div className={`p-4 rounded-3xl transition-all ${wellnessDone ? 'bg-emerald-500 text-white' : 'bg-primary text-white'
                                        }`}>
                                        {wellnessDone ? <Check className="w-6 h-6" /> : <Activity className="w-6 h-6" />}
                                    </div>
                                    <div className="text-left">
                                        <h3 className="font-black text-lg tracking-tight">
                                            {wellnessDone ? 'Wellness Completado' : 'Registra tu Bienestar'}
                                        </h3>
                                        <p className="text-[10px] font-bold uppercase tracking-widest opacity-60 mt-0.5">
                                            {wellnessDone ? 'Gracias por tu reporte' : 'Estado físico y mental previo'}
                                        </p>
                                    </div>
                                </div>
                                {!wellnessDone && <ChevronRight className="w-6 h-6 opacity-30 group-hover:translate-x-1 transition-transform" />}
                            </button>
                        </section>

                        {/* 2. Secondary Actions: RPE & Incident */}
                        <section className="grid grid-cols-2 gap-4">
                            <button
                                onClick={() => setShowRpe(true)}
                                className="bg-purple-50 dark:bg-purple-900/10 border border-purple-100 dark:border-purple-800/30 p-6 rounded-[2rem] flex flex-col items-center gap-3 active:scale-95 transition-all shadow-sm"
                            >
                                <div className="p-3 bg-purple-600 text-white rounded-2xl">
                                    <Dumbbell className="w-5 h-5" />
                                </div>
                                <span className="text-xs font-black uppercase tracking-widest text-purple-700 dark:text-purple-400">RPE Entreno</span>
                            </button>
                            <button
                                onClick={() => setShowIncident(true)}
                                className="bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-800/30 p-6 rounded-[2rem] flex flex-col items-center gap-3 active:scale-95 transition-all shadow-sm"
                            >
                                <div className="p-3 bg-red-600 text-white rounded-2xl">
                                    <AlertTriangle className="w-5 h-5" />
                                </div>
                                <span className="text-xs font-black uppercase tracking-widest text-red-700 dark:text-red-400">Incidencia</span>
                            </button>
                        </section>

                        {/* 3. Conditional State Widget */}
                        <section className="space-y-4">
                            <div className="flex justify-between items-end px-2">
                                <h2 className="font-black text-xs uppercase tracking-widest text-muted-foreground">
                                    {isInjured ? 'Tu Plan de Recuperación' : 'Tu Agenda de Hoy'}
                                </h2>
                                <CalendarIcon className="w-4 h-4 text-muted-foreground/40" />
                            </div>

                            <div className={`p-8 rounded-[2.5rem] border shadow-sm space-y-6
                                ${isInjured
                                    ? 'bg-rose-50 border-rose-100 dark:bg-rose-900/10 dark:border-rose-950'
                                    : 'bg-indigo-50 border-indigo-100 dark:bg-indigo-900/10 dark:border-indigo-950'
                                }
                            `}>
                                {isInjured && (
                                    <div className="flex items-center gap-3 pb-4 border-b border-rose-200/30 dark:border-rose-800/20">
                                        <div className="px-3 py-1 bg-rose-600 text-white text-[10px] font-black rounded-lg uppercase tracking-[0.2em]">
                                            Fase 1: Rehabilitación
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-4">
                                    {/* Today's Tasks */}
                                    {todayTreatments.length === 0 && todaySessions.length === 0 ? (
                                        <div className="py-4 text-center">
                                            <p className="text-sm font-bold text-gray-500">No hay tareas programadas para hoy.</p>
                                        </div>
                                    ) : (
                                        <>
                                            {todayTreatments.map((t: any) => (
                                                <div key={t.id} className="flex items-center gap-4 group">
                                                    <div className="w-12 h-12 flex-shrink-0 bg-white dark:bg-zinc-800 rounded-2xl flex items-center justify-center text-rose-600 dark:text-rose-400 shadow-sm border border-rose-100 dark:border-rose-900/40">
                                                        <Stethoscope className="w-6 h-6" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <p className="text-[10px] font-black text-rose-600/60 dark:text-rose-400/60 uppercase tracking-widest">
                                                            {t.treatment_time || '10:00'} AM - Tratamiento
                                                        </p>
                                                        <h4 className="font-bold text-foreground">
                                                            {t.technique || 'Fisioterapia'} con {t.staff?.last_name || 'Fisio'}
                                                        </h4>
                                                    </div>
                                                    <ArrowRight className="w-4 h-4 text-rose-200 dark:text-rose-800 group-hover:translate-x-1 transition-all" />
                                                </div>
                                            ))}

                                            {todaySessions.map((s: any) => (
                                                <div
                                                    key={s.id}
                                                    onClick={() => s.session_type === 'prevention' && setShowRoutine(s)}
                                                    className={`flex items-center gap-4 group cursor-pointer active:scale-95 transition-all`}
                                                >
                                                    <div className="w-12 h-12 flex-shrink-0 bg-white dark:bg-zinc-800 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-sm border border-indigo-100 dark:border-indigo-900/40">
                                                        <Dumbbell className="w-6 h-6" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <p className="text-[10px] font-black text-indigo-600/60 dark:text-indigo-400/60 uppercase tracking-widest">
                                                            {s.session_time || '11:00'} AM - {s.session_type === 'readaptation' ? 'Readaptación' : 'Prevención'}
                                                        </p>
                                                        <h4 className="font-bold text-foreground">
                                                            {s.objective || 'Entrenamiento'}
                                                        </h4>
                                                    </div>
                                                    {s.session_type === 'prevention' ? (
                                                        <div className="px-3 py-1.5 bg-indigo-600 text-white text-[8px] font-black rounded-xl uppercase tracking-widest shadow-lg shadow-indigo-600/20">
                                                            Ver Rutina
                                                        </div>
                                                    ) : (
                                                        <ArrowRight className="w-4 h-4 text-indigo-200 dark:text-indigo-800 group-hover:translate-x-1 transition-all" />
                                                    )}
                                                </div>
                                            ))}
                                        </>
                                    )}
                                </div>
                            </div>
                        </section>

                        {/* 4. Previous Load Widget */}
                        <section className="bg-zinc-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden shadow-xl">
                            <div className="absolute top-0 right-0 p-16 bg-primary/50/10 rounded-full blur-3xl -mr-8 -mt-8"></div>
                            <div className="relative flex justify-between items-center">
                                <div>
                                    <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-1">Carga de Ayer</p>
                                    <h3 className="text-2xl font-black">
                                        {yesterdayLoad > 800 ? 'MÁXIMO ESFUERZO' : yesterdayLoad > 400 ? 'CARGA ALTA' : 'CARGA LIGERA'}
                                    </h3>
                                    <div className="flex items-center gap-2 mt-2">
                                        <div className="w-32 h-2 bg-zinc-800 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-primary/50 rounded-full"
                                                style={{ width: `${Math.min((yesterdayLoad / 1000) * 100, 100)}%` }}
                                            ></div>
                                        </div>
                                        <span className="text-[10px] font-black text-blue-400">{yesterdayLoad} UA</span>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <Clock className="w-5 h-5 text-blue-400 ml-auto mb-2" />
                                    <p className="text-[10px] font-black text-zinc-500 uppercase">Duración</p>
                                    <p className="font-black text-lg">{yesterdayDuration} MIN</p>
                                </div>
                            </div>
                        </section>
                    </main>
                </>
            )}

            {activeTab === 'calendario' && (
                <MobileCalendar
                    sessions={weeklySessions}
                    treatments={weeklyTreatments}
                />
            )}

            {activeTab === 'perfil' && (
                <MobileProfile
                    player={player}
                    recentRpe={recentRpe}
                    recentGps={recentGps}
                />
            )}

            {/* Bottom Nav */}
            <MobileNav activeTab={activeTab} onTabChange={setActiveTab} />

            {/* Modals */}
            {showWellness && (
                <WellnessQuiz
                    initialData={initialWellness}
                    onClose={() => setShowWellness(false)}
                    onSubmit={handleWellnessSubmit}
                />
            )}

            {showRoutine && (
                <MobileRoutineView
                    session={showRoutine}
                    onClose={() => setShowRoutine(null)}
                />
            )}

            {/* RPE MODAL */}
            {showRpe && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-purple-900/40 backdrop-blur-md animate-fade-in">
                    <div className="bg-white dark:bg-zinc-900 rounded-[3rem] shadow-2xl w-full max-w-md overflow-hidden animate-slide-up border border-purple-100 dark:border-zinc-800">
                        <div className="p-8 bg-purple-600 text-white flex justify-between items-center relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-20 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
                            <div className="flex items-center gap-4 relative">
                                <div className="p-2 bg-white/20 rounded-xl">
                                    <Dumbbell className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-100/60 mb-0.5">Escala de Borg</p>
                                    <h3 className="text-xl font-black tracking-tight">RPE (Esfuerzo)</h3>
                                </div>
                            </div>
                            <button onClick={() => setShowRpe(false)} className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full transition-all relative">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-10 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            <div className="text-center bg-purple-50 dark:bg-purple-900/10 py-8 rounded-[2.5rem] border border-purple-100 dark:border-purple-800/20">
                                <div className={`text-7xl font-black
                                     ${rpeData.value <= 3 ? 'text-green-500' : rpeData.value <= 7 ? 'text-yellow-500' : 'text-red-500'}
                                `}>
                                    {rpeData.value}
                                </div>
                                <p className="text-xs font-black text-purple-400 uppercase tracking-widest mt-2 px-6">
                                    {rpeData.value <= 2 ? 'Muy Suave' :
                                        rpeData.value <= 4 ? 'Suave/Moderado' :
                                            rpeData.value <= 7 ? 'Duro' : 'Máximo Esfuerzo'}
                                </p>
                            </div>

                            <input
                                type="range"
                                min="1" max="10" step="1"
                                className="w-full h-2.5 bg-gray-100 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                                value={rpeData.value}
                                onChange={(e) => setRpeData({ ...rpeData, value: parseInt(e.target.value) })}
                            />

                            <div className="space-y-4">
                                {todaySessions.length > 0 && (
                                    <div className="space-y-2">
                                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">¿Vincular a Sesión?</label>
                                        <select
                                            className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 text-sm font-bold p-4 rounded-2xl outline-none"
                                            value={rpeData.sessionId}
                                            onChange={(e) => {
                                                const sId = e.target.value;
                                                const session = todaySessions.find((s: any) => s.id === sId);
                                                setRpeData({
                                                    ...rpeData,
                                                    sessionId: sId,
                                                    value: session?.rpe || 5
                                                });
                                            }}
                                        >
                                            <option value="">-- Sesión Genérica / Grupo --</option>
                                            {todaySessions.map((s: any) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.rpe ? '✓ ' : ''}{s.session_time || '??:??'} - {s.objective || (s.session_type === 'readaptation' ? 'Readaptación' : 'Prevención')}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {!rpeData.sessionId && (
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-gray-400 mb-1 uppercase tracking-widest ml-2">Duración</label>
                                            <input
                                                type="number"
                                                className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-4 rounded-2xl text-center font-black"
                                                value={rpeData.duration}
                                                onChange={(e) => setRpeData({ ...rpeData, duration: parseInt(e.target.value) })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-gray-400 mb-1 uppercase tracking-widest ml-2">Hora</label>
                                            <input
                                                type="time"
                                                className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-4 rounded-2xl text-center font-black"
                                                value={rpeData.time}
                                                onChange={(e) => setRpeData({ ...rpeData, time: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                )}

                                <textarea
                                    className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-4 rounded-2xl h-24 resize-none text-sm font-medium outline-none"
                                    placeholder="Notas opcionales..."
                                    value={rpeData.notes}
                                    onChange={(e) => setRpeData({ ...rpeData, notes: e.target.value })}
                                />
                            </div>

                            <button
                                onClick={handleRpeSubmit}
                                disabled={submitting}
                                className="w-full bg-purple-600 text-white py-5 rounded-[2rem] text-lg font-black shadow-xl shadow-purple-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                            >
                                {submitting ? 'Guardando...' : 'Registrar Esfuerzo'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* INCIDENT MODAL */}
            {showIncident && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-red-900/40 backdrop-blur-md animate-fade-in">
                    <div className="bg-white dark:bg-zinc-900 rounded-[3rem] shadow-2xl w-full max-w-md overflow-hidden animate-slide-up border border-red-100 dark:border-zinc-800">
                        <div className="p-8 bg-black text-white flex justify-between items-center relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-20 bg-red-600/20 rounded-full blur-2xl -mr-10 -mt-10"></div>
                            <div className="flex items-center gap-4 relative">
                                <div className="p-2 bg-white/20 rounded-xl">
                                    <AlertTriangle className="w-6 h-6 text-red-500" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-100/60 mb-0.5">Alerta Médica</p>
                                    <h3 className="text-xl font-black tracking-tight">Nueva Incidencia</h3>
                                </div>
                            </div>
                            <button onClick={() => setShowIncident(false)} className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full transition-all relative">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-10 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            <div className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-gray-400 mb-2 uppercase tracking-widest ml-2">Naturaleza</label>
                                    <select
                                        className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-5 rounded-3xl outline-none font-bold"
                                        value={incidentData.type}
                                        onChange={(e) => setIncidentData({ ...incidentData, type: e.target.value })}
                                    >
                                        <option value="discomfort">Molestia Física</option>
                                        <option value="illness">Enfermedad (Fiebre, Gripe...)</option>
                                        <option value="treatment_request">Solicitud Tratamiento</option>
                                        <option value="training_request">Solicitud Entrenamiento</option>
                                        <option value="other">Otro</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black text-gray-400 mb-2 uppercase tracking-widest ml-2">Descripción Detail</label>
                                    <textarea
                                        className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-5 rounded-3xl h-40 resize-none font-medium outline-none"
                                        placeholder="Describe brevemente lo que ocurre..."
                                        value={incidentData.description}
                                        onChange={(e) => setIncidentData({ ...incidentData, description: e.target.value })}
                                    />
                                </div>
                            </div>

                            <button
                                onClick={handleIncidentSubmit}
                                disabled={submitting}
                                className="w-full bg-red-600 text-white py-5 rounded-[2rem] text-lg font-black shadow-xl shadow-red-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                            >
                                {submitting ? 'Enviando...' : 'Reportar Incidencia'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Bottom Nav */}
            <MobileNav activeTab={activeTab} onTabChange={setActiveTab} />
        </div>
    )
}
