'use client'

import { useMemo, useState, useEffect } from 'react'
import { Clock, Stethoscope, Dumbbell, ChevronRight } from 'lucide-react'

interface MobileCalendarProps {
    sessions: any[]
    treatments: any[]
}

export default function MobileCalendar({ sessions, treatments }: MobileCalendarProps) {
    const [isMounted, setIsMounted] = useState(false)

    useEffect(() => {
        setIsMounted(true)
    }, [])

    const weekDays = useMemo(() => {
        const startOfWeek = new Date()
        const day = startOfWeek.getDay()
        const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1)
        const monday = new Date(startOfWeek.setDate(diff))

        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date(monday)
            d.setDate(monday.getDate() + i)
            return d
        })
    }, [])

    const eventsByDay = useMemo(() => {
        const grouped: Record<string, any[]> = {}

        sessions.forEach(s => {
            const dateStr = s.session_date.split('T')[0]
            if (!grouped[dateStr]) grouped[dateStr] = []
            grouped[dateStr].push({ ...s, type: 'session' })
        })

        treatments.forEach(t => {
            const dateStr = t.treatment_date.split('T')[0]
            if (!grouped[dateStr]) grouped[dateStr] = []
            grouped[dateStr].push({ ...t, type: 'treatment' })
        })

        // Sort by time
        Object.keys(grouped).forEach(day => {
            grouped[day].sort((a, b) => (a.session_time || a.treatment_time || '').localeCompare(b.session_time || b.treatment_time || ''))
        })

        return grouped
    }, [sessions, treatments])

    return (
        <div className="space-y-6 pb-12 animate-fade-in">
            <header className="px-6 pt-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Agenda Semanal</h2>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mt-1">
                    {isMounted ? `${weekDays[0].toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} - ${weekDays[6].toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}` : '...'}
                </p>
            </header>

            <div className="space-y-4 px-6">
                {weekDays.map((day, idx) => {
                    const dateStr = day.toISOString().split('T')[0]
                    const isToday = isMounted && dateStr === new Date().toISOString().split('T')[0]
                    const events = eventsByDay[dateStr] || []

                    return (
                        <div key={idx} className={`space-y-3 ${isToday ? 'relative' : ''}`}>
                            <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shadow-sm
                                    ${isToday ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-zinc-800 text-gray-500'}
                                `}>
                                    {day.getDate()}
                                </div>
                                <span className={`text-[10px] font-black uppercase tracking-widest ${isToday ? 'text-blue-600' : 'text-gray-400'}`}>
                                    {day.toLocaleDateString('es-ES', { weekday: 'long' })}
                                </span>
                            </div>

                            <div className="pl-4 border-l-2 border-gray-100 dark:border-zinc-800 space-y-3 ml-4">
                                {events.length === 0 ? (
                                    <p className="text-[10px] font-bold text-gray-300 dark:text-zinc-700 uppercase tracking-widest py-1">Sin actividades</p>
                                ) : (
                                    events.map((event, eIdx) => (
                                        <div
                                            key={eIdx}
                                            className={`p-4 rounded-2xl border flex items-center justify-between group active:scale-95 transition-all shadow-sm
                                                ${event.type === 'treatment'
                                                    ? 'bg-rose-50 border-rose-100 text-rose-700 dark:bg-rose-900/10 dark:border-rose-900/40 dark:text-rose-400'
                                                    : 'bg-indigo-50 border-indigo-100 text-indigo-700 dark:bg-indigo-900/10 dark:border-indigo-900/40 dark:text-indigo-400'
                                                }
                                            `}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`p-2 rounded-xl ${event.type === 'treatment' ? 'bg-rose-500' : 'bg-indigo-600'} text-white`}>
                                                    {event.type === 'treatment' ? <Stethoscope className="w-4 h-4" /> : <Dumbbell className="w-4 h-4" />}
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black opacity-60 flex items-center gap-1 uppercase tracking-widest">
                                                        <Clock className="w-3 h-3" />
                                                        {event.session_time || event.treatment_time}
                                                    </p>
                                                    <h4 className="font-bold text-sm tracking-tight truncate max-w-[180px]">
                                                        {event.objective || event.technique || (event.session_type === 'readaptation' ? 'Readaptación' : 'Sesión')}
                                                    </h4>
                                                </div>
                                            </div>
                                            <ChevronRight className="w-4 h-4 opacity-40" />
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
