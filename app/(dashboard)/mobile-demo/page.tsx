'use client'

import PlayerMobileView from '@/components/PlayerMobileView'
import { useEffect, useState } from 'react'

export default function MobileDemoPage() {
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    if (!mounted) return null

    const mockPlayer = {
        id: 'demo-player',
        name: 'Carlos Rodríguez',
        photo_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=256&h=256&auto=format&fit=crop',
        number: 10
    }

    const mockSessions = [
        {
            id: 's1',
            session_time: '11:00',
            session_type: 'prevention',
            objective: 'Prevención CORE & Movilidad',
            duration_minutes: 45,
            exercises: JSON.stringify([
                { name: 'Plancha Frontal', sets: 3, reps: '45s', notes: 'Mantener espalda recta' },
                { name: 'Bird-Dog', sets: 3, reps: 12, notes: 'Controlar rotación pélvica' },
                { name: 'Movilidad Cadera 90/90', sets: 2, reps: 10 }
            ])
        }
    ]

    const mockTreatments = [
        {
            id: 't1',
            treatment_time: '10:00',
            technique: 'Masaje Descarga',
            staff: { first_name: 'Pablo', last_name: 'García' }
        }
    ]

    const mockInjury = {
        id: 'i1',
        diagnosis: 'Rotura Fibrilar Isquios',
        recovery_step: 1
    }

    return (
        <div className="bg-zinc-950 min-h-screen flex items-center justify-center p-8 overflow-hidden">
            {/* iPhone 17 Pro Simulation Frame */}
            <div className="relative mx-auto animate-in zoom-in duration-1000">
                {/* External Titanium Frame */}
                <div className="relative border-zinc-400/20 bg-zinc-900 border-[1.5px] rounded-[3.5rem] h-[850px] w-[395px] shadow-[0_0_100px_rgba(37,99,235,0.1)] p-3">
                    {/* Inner Case / Bezels */}
                    <div className="w-full h-full bg-zinc-950 rounded-[3rem] p-1.5 shadow-inner relative overflow-hidden ring-1 ring-white/5">

                        {/* Side Buttons (Iphone 17 Pro Style) */}
                        {/* Action Button */}
                        <div className="h-[32px] w-[3px] bg-zinc-700 absolute -left-[4.5px] top-40 rounded-l-md shadow-sm border-r border-zinc-950"></div>
                        {/* Volume Buttons */}
                        <div className="h-[60px] w-[3.5px] bg-zinc-700 absolute -left-[4.5px] top-[210px] rounded-l-md shadow-sm border-r border-zinc-950"></div>
                        <div className="h-[60px] w-[3.5px] bg-zinc-700 absolute -left-[4.5px] top-[285px] rounded-l-md shadow-sm border-r border-zinc-950"></div>
                        {/* Power Button */}
                        <div className="h-[100px] w-[3.5px] bg-zinc-700 absolute -right-[4.5px] top-[240px] rounded-r-md shadow-sm border-l border-zinc-950"></div>

                        {/* Screen Content */}
                        <div className="w-full h-full bg-white dark:bg-zinc-950 rounded-[2.8rem] overflow-hidden relative shadow-2xl glass-reflection">
                            <div className="w-full h-full overflow-y-auto no-scrollbar">
                                <PlayerMobileView
                                    player={mockPlayer}
                                    initialSessions={mockSessions}
                                    initialTreatments={mockTreatments}
                                    initialWellness={null}
                                    activeInjury={mockInjury}
                                    yesterdayLoad={450}
                                    yesterdayDuration={95}
                                    weeklySessions={[
                                        { id: '1', session_date: new Date().toISOString(), session_time: '11:00', objective: 'Fuerza Explosiva', session_type: 'prevention', staff: { first_name: 'Juan', last_name: 'Pérez' } },
                                        { id: '2', session_date: new Date(Date.now() + 86400000).toISOString(), session_time: '10:30', objective: 'CORE & Estabilidad', session_type: 'prevention', staff: { first_name: 'Sara', last_name: 'García' } }
                                    ]}
                                    weeklyTreatments={[
                                        { id: 't1', treatment_date: new Date().toISOString(), treatment_time: '12:30', technique: 'Masaje Descarga', staff: { first_name: 'Elena', last_name: 'Fisio' } }
                                    ]}
                                    recentRpe={[
                                        { id: 'r1', rpe_value: 7, created_at: new Date().toISOString() },
                                        { id: 'r2', rpe_value: 5, created_at: new Date(Date.now() - 86400000).toISOString() }
                                    ]}
                                    recentGps={[
                                        { id: 'g1', date: new Date().toISOString().split('T')[0], total_distance: 5200, hsr_distance: 450, max_speed: 31.2, eccentrics: 12 },
                                        { id: 'g2', date: new Date(Date.now() - 86400000).toISOString().split('T')[0], total_distance: 4800, hsr_distance: 320, max_speed: 29.5, eccentrics: 8 }
                                    ]}
                                />
                            </div>

                            {/* Dynamic Island Pro */}
                            <div className="absolute top-3 left-1/2 -translate-x-1/2 group">
                                <div className="w-32 h-9 bg-black rounded-[2.5rem] shadow-lg flex items-center justify-between px-3 overflow-hidden transition-all duration-500 group-hover:w-[350px] group-hover:h-32 group-hover:rounded-[2rem] group-hover:mt-2">
                                    <div className="w-3 h-3 bg-zinc-800 rounded-full flex-shrink-0"></div>
                                    <div className="w-1.5 h-1.5 bg-blue-500 rounded-full flex-shrink-0 group-hover:opacity-0"></div>
                                    <div className="w-14 h-4 bg-zinc-800 rounded-full flex-shrink-0 group-hover:opacity-0"></div>

                                    {/* Expanded Dynamic Island Content (Hidden by default) */}
                                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 flex items-center justify-around p-4 transition-opacity duration-300">
                                        <div className="text-white text-center">
                                            <p className="text-[10px] font-bold text-blue-400">EN CURSO</p>
                                            <p className="text-sm font-black text-white leading-tight">Sesión: CORE</p>
                                        </div>
                                        <div className="h-10 w-[1px] bg-zinc-800"></div>
                                        <div className="text-white text-center">
                                            <p className="text-[10px] font-bold text-blue-400">DURACIÓN</p>
                                            <p className="text-sm font-black text-white leading-tight">00:42:15</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Bottom Indicator */}
                            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-32 h-1.5 bg-black/20 dark:bg-white/20 rounded-full"></div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Presentation Details */}
            <div className="hidden 2xl:block absolute left-20 top-1/2 -translate-y-1/2 space-y-12">
                <div className="space-y-2">
                    <h2 className="text-6xl font-black text-white tracking-tighter">IPhone 17 Pro <br /><span className="text-primary italic">Simulated</span></h2>
                    <p className="text-zinc-500 font-bold uppercase tracking-widest text-xs">MedSoccer Pro Mobile Ecosystem</p>
                </div>

                <div className="grid grid-cols-1 gap-8 max-w-sm">
                    <div className="p-6 bg-zinc-900/50 border border-white/5 rounded-3xl backdrop-blur-xl">
                        <h3 className="text-white font-black mb-2 uppercase text-xs tracking-widest">Tecnología</h3>
                        <p className="text-zinc-400 text-sm leading-relaxed font-bold">Arquitectura PWA de alto rendimiento cargada en un contenedor simulado de nueva generación (Titanum Build).</p>
                    </div>
                    <div className="p-6 bg-zinc-900/50 border border-white/5 rounded-3xl backdrop-blur-xl">
                        <h3 className="text-white font-black mb-2 uppercase text-xs tracking-widest">Interactividad</h3>
                        <p className="text-zinc-400 text-sm leading-relaxed font-bold">Pasa el ratón sobre la **Dynamic Island** superior para ver las capacidades de mutitarea en tiempo real.</p>
                    </div>
                </div>
            </div>
        </div>
    )
}
