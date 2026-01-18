'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ChevronLeft, ChevronRight, Heart, Shield, Activity, Users, Calendar as CalendarIcon, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'

interface PlayerCalendarProps {
    player: any
    userRole: string
}

interface CalendarEvent {
    id: string
    event_type: 'physiotherapy' | 'prevention' | 'readaptation' | 'team_training' | 'event'
    title: string
    description: string | null
    event_date: string
    event_time: string | null
    duration: number | null
    location: string | null
}

const EVENT_TYPES = {
    physiotherapy: {
        name: 'Fisioterapia',
        color: '#dc2626',
        bgColor: 'bg-red-600',
        textColor: 'text-red-600',
        lightBg: 'bg-red-100',
        darkBg: 'bg-red-600',
        icon: Heart,
    },
    prevention: {
        name: 'Prevención',
        color: '#3b82f6',
        bgColor: 'bg-blue-500',
        textColor: 'text-blue-500',
        lightBg: 'bg-blue-100',
        darkBg: 'bg-blue-500',
        icon: Shield,
    },
    readaptation: {
        name: 'Readaptación',
        color: '#f97316',
        bgColor: 'bg-orange-500',
        textColor: 'text-orange-500',
        lightBg: 'bg-orange-100',
        darkBg: 'bg-orange-500',
        icon: Activity,
    },
    team_training: {
        name: 'Entrenamiento Equipo',
        color: '#10b981',
        bgColor: 'bg-emerald-500',
        textColor: 'text-emerald-500',
        lightBg: 'bg-emerald-100',
        darkBg: 'bg-emerald-500',
        icon: Users,
    },
    event: {
        name: 'Eventos',
        color: '#8b5cf6',
        bgColor: 'bg-violet-500',
        textColor: 'text-violet-500',
        lightBg: 'bg-violet-100',
        darkBg: 'bg-violet-500',
        icon: CalendarIcon,
    },
}

export default function PlayerCalendar({ player, userRole }: PlayerCalendarProps) {
    const [currentDate, setCurrentDate] = useState(new Date())
    const [events, setEvents] = useState<CalendarEvent[]>([])
    const [loading, setLoading] = useState(true)
    const [activeFilters, setActiveFilters] = useState<string[]>(Object.keys(EVENT_TYPES))
    const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
    const supabase = createClient()

    useEffect(() => {
        loadEvents()
    }, [currentDate, activeFilters])

    const loadEvents = async () => {
        setLoading(true)

        const year = currentDate.getFullYear()
        const month = currentDate.getMonth()
        const firstDay = new Date(year, month, 1).toISOString().split('T')[0]
        const lastDay = new Date(year, month + 1, 0).toISOString().split('T')[0]

        let query = supabase
            .from('calendar_events')
            .select('*')
            .eq('player_id', player.id)
            .gte('event_date', firstDay)
            .lte('event_date', lastDay)
            .is('deleted_at', null)

        if (activeFilters.length > 0 && activeFilters.length < Object.keys(EVENT_TYPES).length) {
            query = query.in('event_type', activeFilters)
        }

        const { data } = await query

        setEvents(data || [])
        setLoading(false)
    }

    const getDaysInMonth = () => {
        const year = currentDate.getFullYear()
        const month = currentDate.getMonth()
        const firstDay = new Date(year, month, 1)
        const lastDay = new Date(year, month + 1, 0)
        const daysInMonth = lastDay.getDate()
        const startingDayOfWeek = firstDay.getDay()

        return { daysInMonth, startingDayOfWeek }
    }

    const getEventsForDay = (day: number) => {
        const dateStr = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth(),
            day
        ).toISOString().split('T')[0]

        return events.filter((e) => e.event_date === dateStr)
    }

    const toggleFilter = (filterKey: string) => {
        setActiveFilters(prev =>
            prev.includes(filterKey)
                ? prev.filter(f => f !== filterKey)
                : [...prev, filterKey]
        )
    }

    const { daysInMonth, startingDayOfWeek } = getDaysInMonth()
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1)
    const emptyDays = Array.from({ length: startingDayOfWeek }, (_, i) => i)

    const monthName = currentDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })

    const previousMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
    }

    const nextMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))
    }

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            {/* Header */}
            <div className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground p-6 rounded-[2rem] shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-32 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16"></div>

                <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link
                            href={`/players/${player.id}`}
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
                                Calendario Personal
                            </p>
                            <h1 className="text-2xl font-black tracking-tight">
                                {player.number && `#${player.number} - `}{player.name}
                            </h1>
                            <p className="text-sm text-primary-foreground/80 font-medium capitalize">{monthName}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button onClick={previousMonth} className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-colors">
                            <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button onClick={nextMonth} className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-colors">
                            <ChevronRight className="h-5 w-5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Filtros */}
            <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                <h3 className="font-bold text-foreground mb-4">Filtros</h3>
                <div className="flex flex-wrap gap-3">
                    {Object.entries(EVENT_TYPES).map(([key, type]) => {
                        const Icon = type.icon
                        const isActive = activeFilters.includes(key)
                        const eventCount = events.filter(e => e.event_type === key).length

                        return (
                            <button
                                key={key}
                                onClick={() => toggleFilter(key)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition-all ${isActive
                                    ? `${type.darkBg} text-white shadow-lg`
                                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span>{type.name}</span>
                                {eventCount > 0 && (
                                    <span className={`text-xs px-2 py-0.5 rounded-full ${isActive ? 'bg-white/20' : 'bg-background'
                                        }`}>
                                        {eventCount}
                                    </span>
                                )}
                            </button>
                        )
                    })}
                </div>
            </div>

            {/* Calendar Grid */}
            <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                {/* Weekday Headers */}
                <div className="grid grid-cols-7 gap-2 mb-2">
                    {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((day) => (
                        <div key={day} className="text-center font-bold text-muted-foreground text-sm py-2">
                            {day}
                        </div>
                    ))}
                </div>

                {/* Calendar Days */}
                <div className="grid grid-cols-7 gap-2">
                    {/* Empty cells for days before month start */}
                    {emptyDays.map((_, idx) => (
                        <div key={`empty-${idx}`} className="aspect-square" />
                    ))}

                    {/* Actual days */}
                    {days.map((day) => {
                        const dayEvents = getEventsForDay(day)
                        const isToday =
                            day === new Date().getDate() &&
                            currentDate.getMonth() === new Date().getMonth() &&
                            currentDate.getFullYear() === new Date().getFullYear()

                        return (
                            <div
                                key={day}
                                className={`
                                    aspect-square border rounded-xl p-2 transition-all
                                    ${isToday ? 'border-primary border-2 bg-primary/5' : 'border-border'}
                                `}
                            >
                                <div className="h-full flex flex-col">
                                    <div className={`text-sm font-bold mb-1 ${isToday ? 'text-primary' : 'text-foreground'}`}>
                                        {day}
                                    </div>

                                    <div className="flex-1 space-y-1 overflow-y-auto">
                                        {dayEvents.slice(0, 4).map((event) => {
                                            const eventType = EVENT_TYPES[event.event_type]
                                            return (
                                                <button
                                                    key={event.id}
                                                    onClick={() => setSelectedEvent(event)}
                                                    className={`w-full text-left text-xs px-1.5 py-0.5 rounded truncate ${eventType.lightBg} ${eventType.textColor} font-semibold hover:opacity-80 transition-opacity`}
                                                    title={`${event.event_time ? event.event_time.slice(0, 5) + ' - ' : ''}${event.title}`}
                                                >
                                                    {event.event_time && <span className="mr-1">{event.event_time.slice(0, 5)}</span>}
                                                    {event.title}
                                                </button>
                                            )
                                        })}
                                        {dayEvents.length > 4 && (
                                            <div className="text-xs text-muted-foreground font-semibold">
                                                +{dayEvents.length - 4} más
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* Modal de Detalles del Evento */}
            {selectedEvent && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedEvent(null)}>
                    <div className="bg-card rounded-2xl max-w-lg w-full p-6" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3">
                                {(() => {
                                    const Icon = EVENT_TYPES[selectedEvent.event_type].icon
                                    return <Icon className="w-6 h-6" style={{ color: EVENT_TYPES[selectedEvent.event_type].color }} />
                                })()}
                                <div>
                                    <h3 className="text-xl font-black text-foreground">{selectedEvent.title}</h3>
                                    <p className="text-sm text-muted-foreground">{EVENT_TYPES[selectedEvent.event_type].name}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedEvent(null)} className="text-muted-foreground hover:text-foreground">
                                ✕
                            </button>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <p className="text-sm font-bold text-muted-foreground">Fecha</p>
                                <p className="text-foreground">
                                    {new Date(selectedEvent.event_date).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                                </p>
                            </div>

                            {selectedEvent.event_time && (
                                <div>
                                    <p className="text-sm font-bold text-muted-foreground">Hora</p>
                                    <p className="text-foreground">{selectedEvent.event_time.slice(0, 5)}</p>
                                </div>
                            )}

                            {selectedEvent.duration && (
                                <div>
                                    <p className="text-sm font-bold text-muted-foreground">Duración</p>
                                    <p className="text-foreground">{selectedEvent.duration} minutos</p>
                                </div>
                            )}

                            {selectedEvent.location && (
                                <div>
                                    <p className="text-sm font-bold text-muted-foreground">Ubicación</p>
                                    <p className="text-foreground">{selectedEvent.location}</p>
                                </div>
                            )}

                            {selectedEvent.description && (
                                <div>
                                    <p className="text-sm font-bold text-muted-foreground">Descripción</p>
                                    <p className="text-foreground">{selectedEvent.description}</p>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={() => setSelectedEvent(null)}
                            className="w-full mt-6 px-6 py-3 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground transition-all font-bold"
                        >
                            Cerrar
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
