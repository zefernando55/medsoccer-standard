'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ChevronLeft, ChevronRight, Plus, Heart, Shield, Activity, Users, Calendar as CalendarIcon } from 'lucide-react'
import CalendarEventModal from '@/components/CalendarEventModal'
import { useI18n } from '@/lib/i18n/I18nContext'

interface CalendarEvent {
    id: string
    event_type: 'physiotherapy' | 'prevention' | 'readaptation' | 'team_training' | 'event'
    title: string
    description: string | null
    event_date: string
    event_time: string | null
    duration: number | null
    location: string | null
    player_id: string | null
    is_team_event: boolean
    treatment_id?: string | null
    session_id?: string | null
    player?: { name: string; number: number }
    staff?: { first_name: string; last_name: string }
}

const EVENT_TYPES = {
    physiotherapy: {
        name: 'Fisioterapia',
        color: '#ef4444',
        bgColor: 'bg-red-500',
        textColor: 'text-red-500',
        lightBg: 'bg-red-50',
        darkBg: 'bg-red-500',
        icon: Heart,
    },
    prevention: {
        name: 'Prevención',
        color: '#3b82f6',
        bgColor: 'bg-blue-500',
        textColor: 'text-blue-500',
        lightBg: 'bg-blue-50',
        darkBg: 'bg-blue-500',
        icon: Shield,
    },
    readaptation: {
        name: 'Readaptación',
        color: '#f97316',
        bgColor: 'bg-orange-500',
        textColor: 'text-orange-500',
        lightBg: 'bg-orange-50',
        darkBg: 'bg-orange-500',
        icon: Activity,
    },
    team_training: {
        name: 'Entrenamiento Equipo',
        color: '#10b981',
        bgColor: 'bg-emerald-500',
        textColor: 'text-emerald-500',
        lightBg: 'bg-emerald-50',
        darkBg: 'bg-emerald-500',
        icon: Users,
    },
    event: {
        name: 'Eventos',
        color: '#8b5cf6',
        bgColor: 'bg-violet-500',
        textColor: 'text-violet-500',
        lightBg: 'bg-violet-50',
        darkBg: 'bg-violet-500',
        icon: CalendarIcon,
    },
}

export default function CalendarPage() {
    const { t, language } = useI18n()
    const [currentDate, setCurrentDate] = useState(new Date())
    const [events, setEvents] = useState<CalendarEvent[]>([])
    const [loading, setLoading] = useState(true)
    const [modalOpen, setModalOpen] = useState(false)
    const [selectedDate, setSelectedDate] = useState<Date>(new Date())
    const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
    const [activeFilters, setActiveFilters] = useState<string[]>(Object.keys(EVENT_TYPES))
    const [userRole, setUserRole] = useState<string>('player')
    const supabase = createClient()

    useEffect(() => {
        loadUserRole()
        loadEvents()
    }, [currentDate, activeFilters])

    const loadUserRole = async () => {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
            const { data: profile } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .single()

            setUserRole(profile?.role || 'player')
        }
    }


    const loadEvents = async () => {
        setLoading(true)

        const year = currentDate.getFullYear()
        const month = currentDate.getMonth()

        // Use local date parts to avoid timezone shifts from toISOString()
        const firstDay = `${year}-${String(month + 1).padStart(2, '0')}-01`
        const lastDayDate = new Date(year, month + 1, 0)
        const lastDay = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDayDate.getDate()).padStart(2, '0')}`

        let query = supabase
            .from('calendar_events')
            .select('*, player:players(name, number), staff:staff(first_name, last_name)')
            .gte('event_date', firstDay)
            .lte('event_date', lastDay)
            .is('deleted_at', null)
            .is('parent_event_id', null) // Solo eventos padre o individuales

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
        // getDay() returns 0 for Sunday, 1 for Monday...
        // We want 0 for Monday, 6 for Sunday
        let startingDayOfWeek = firstDay.getDay()
        startingDayOfWeek = startingDayOfWeek === 0 ? 6 : startingDayOfWeek - 1

        return { daysInMonth, startingDayOfWeek }
    }

    const getEventsForDay = (day: number) => {
        const year = currentDate.getFullYear()
        const month = String(currentDate.getMonth() + 1).padStart(2, '0')
        const dayStr = String(day).padStart(2, '0')
        const dateStr = `${year}-${month}-${dayStr}`
        return events.filter((e) => e.event_date === dateStr)
    }

    const handleDayClick = (day: number) => {
        const clickedDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day)
        setSelectedDate(clickedDate)
        setSelectedEvent(null)
        setModalOpen(true)
    }

    const handleEventClick = (e: React.MouseEvent, event: CalendarEvent) => {
        e.stopPropagation()
        setSelectedDate(new Date(event.event_date + 'T12:00:00'))
        setSelectedEvent(event)
        setModalOpen(true)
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

    const getLocale = (lang: string) => {
        switch (lang) {
            case 'fr': return 'fr-FR'
            case 'ru': return 'ru-RU'
            case 'en': return 'en-US'
            default: return 'es-ES'
        }
    }

    const monthName = currentDate.toLocaleDateString(getLocale(language), { month: 'long', year: 'numeric' })
    const weekDays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

    const previousMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
    }

    const nextMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))
    }

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-foreground capitalize">{monthName}</h1>
                    <p className="text-muted-foreground mt-1">{t('calendar.subtitle')}</p>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={previousMonth} className="p-2 hover:bg-muted rounded-xl transition-colors">
                        <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button onClick={nextMonth} className="p-2 hover:bg-muted rounded-xl transition-colors">
                        <ChevronRight className="h-5 w-5" />
                    </button>
                </div>
            </div>

            {/* Filtros */}
            <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                <h3 className="font-bold text-foreground mb-4">{t('calendar.filters')}</h3>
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
                                <span>{t(`calendar.types.${key}` as any)}</span>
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
                    {weekDays.map((day) => (
                        <div key={day} className="text-center font-bold text-muted-foreground text-sm py-2">
                            {t(`calendar.days.${day}` as any)}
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
                                onClick={() => handleDayClick(day)}
                                className={`
                                    aspect-square border rounded-xl p-2 hover:border-primary/50 transition-all cursor-pointer hover:shadow-md
                                    ${isToday ? 'border-primary border-2 bg-primary/5' : 'border-border'}
                                `}
                            >
                                <div className="h-full flex flex-col">
                                    <div className={`text-sm font-bold mb-1 ${isToday ? 'text-primary' : 'text-foreground'}`}>
                                        {day}
                                    </div>

                                    <div className="flex-1 space-y-1 overflow-y-auto">
                                        {dayEvents.slice(0, 3).map((event) => {
                                            // Force red if it is a treatment
                                            const isTreatment = !!event.treatment_id || event.event_type === 'physiotherapy'
                                            const eventType = isTreatment ? EVENT_TYPES.physiotherapy : (EVENT_TYPES[event.event_type as keyof typeof EVENT_TYPES] || EVENT_TYPES.event)

                                            return (
                                                <div
                                                    key={event.id}
                                                    onClick={(e) => handleEventClick(e, event)}
                                                    className={`text-xs px-1.5 py-0.5 rounded truncate ${eventType.lightBg} ${eventType.textColor} font-semibold hover:brightness-95 transition-all outline-none border-l-2 ${eventType.bgColor.replace('bg-', 'border-')}`}
                                                    title={`${event.event_time ? event.event_time.slice(0, 5) + ' - ' : ''}${event.title}${event.player ? ' - ' + event.player.name : ''}${event.staff ? ' (Responsable: ' + event.staff.first_name + ' ' + event.staff.last_name + ')' : ''}`}
                                                >
                                                    {event.event_time && <span className="mr-1">{event.event_time.slice(0, 5)}</span>}
                                                    {event.is_team_event ? '👥' : event.player?.name.split(' ')[0] || event.title}
                                                    {event.staff && <span className="ml-1 opacity-60 font-normal">({event.staff.first_name[0]})</span>}
                                                </div>
                                            )
                                        })}
                                        {dayEvents.length > 3 && (
                                            <div className="text-xs text-muted-foreground font-semibold">
                                                +{dayEvents.length - 3} {t('calendar.more_events').replace('{count}', '')}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* Modal */}
            <CalendarEventModal
                isOpen={modalOpen}
                onClose={() => {
                    setModalOpen(false)
                    setSelectedEvent(null)
                }}
                selectedDate={selectedDate}
                onEventCreated={loadEvents}
                userRole={userRole}
                initialEvent={selectedEvent}
            />
        </div>
    )
}
