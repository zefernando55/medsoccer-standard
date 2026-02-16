'use client'

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ChevronLeft, ChevronRight, Plus, Heart, Shield, Activity, Users, Calendar as CalendarIcon } from 'lucide-react'
import CalendarEventModal from '@/components/CalendarEventModal'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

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
        name: 'physiotherapy',
        color: '#ef4444',
        bgColor: 'bg-red-500',
        textColor: 'text-red-500',
        lightBg: 'bg-red-50',
        darkBg: 'bg-red-500',
        icon: Heart,
    },
    prevention: {
        name: 'prevention',
        color: '#3b82f6',
        bgColor: 'bg-blue-500',
        textColor: 'text-blue-500',
        lightBg: 'bg-blue-50',
        darkBg: 'bg-blue-500',
        icon: Shield,
    },
    readaptation: {
        name: 'readaptation',
        color: '#f97316',
        bgColor: 'bg-orange-500',
        textColor: 'text-orange-500',
        lightBg: 'bg-orange-50',
        darkBg: 'bg-orange-500',
        icon: Activity,
    },
    team_training: {
        name: 'team_training',
        color: '#10b981',
        bgColor: 'bg-emerald-500',
        textColor: 'text-emerald-500',
        lightBg: 'bg-emerald-50',
        darkBg: 'bg-emerald-500',
        icon: Users,
    },
    event: {
        name: 'event',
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
    const { organizationId, loading: orgLoading } = useCurrentOrganization()
    const [currentDate, setCurrentDate] = useState(new Date())
    const [events, setEvents] = useState<CalendarEvent[]>([])
    const [loading, setLoading] = useState(true)
    const [modalOpen, setModalOpen] = useState(false)
    const [selectedDate, setSelectedDate] = useState<Date>(new Date())
    const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
    const [activeFilters, setActiveFilters] = useState<string[]>(Object.keys(EVENT_TYPES))
    const [view, setView] = useState<'day' | 'week' | 'month'>('month')
    const [userRole, setUserRole] = useState<string>('player')
    const supabase = createClient()

    useEffect(() => {
        if (!orgLoading && organizationId) {
            loadUserRole()
            loadEvents()
        } else if (!orgLoading && !organizationId) {
            setLoading(false)
        }
    }, [currentDate, activeFilters, view, organizationId, orgLoading])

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

        let firstDay = ''
        let lastDay = ''

        if (view === 'month') {
            firstDay = `${year}-${String(month + 1).padStart(2, '0')}-01`
            const lastDayDate = new Date(year, month + 1, 0)
            lastDay = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDayDate.getDate()).padStart(2, '0')}`
        } else if (view === 'week') {
            const start = new Date(currentDate)
            const day = start.getDay()
            const diff = start.getDate() - day + (day === 0 ? -6 : 1)
            start.setDate(diff)
            const end = new Date(start)
            end.setDate(start.getDate() + 6)
            firstDay = start.toISOString().split('T')[0]
            lastDay = end.toISOString().split('T')[0]
        } else {
            // Day view
            firstDay = currentDate.toISOString().split('T')[0]
            lastDay = firstDay
        }

        if (!organizationId) return

        let query = supabase
            .from('calendar_events')
            .select('*, player:players(name, number), staff:staff(first_name, last_name)')
            .eq('organization_id', organizationId)
            .gte('event_date', firstDay)
            .lte('event_date', lastDay)
            .is('deleted_at', null)
            .is('parent_event_id', null)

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
    const weekDays = ['mon', 'tue', 'wed', 'thu', 'vie', 'sat', 'sun']

    const navigate = (direction: number) => {
        const d = new Date(currentDate)
        if (view === 'month') d.setMonth(d.getMonth() + direction)
        else if (view === 'week') d.setDate(d.getDate() + (direction * 7))
        else d.setDate(d.getDate() + direction)
        setCurrentDate(d)
    }

    const title = useMemo(() => {
        if (view === 'month') return monthName
        if (view === 'day') return currentDate.toLocaleDateString(getLocale(language), { day: 'numeric', month: 'long', year: 'numeric' })

        const start = new Date(currentDate)
        const day = start.getDay()
        const diff = start.getDate() - day + (day === 0 ? -6 : 1)
        start.setDate(diff)
        const end = new Date(start)
        end.setDate(start.getDate() + 6)

        return `${start.getDate()} ${start.toLocaleDateString(getLocale(language), { month: 'short' })} - ${end.getDate()} ${end.toLocaleDateString(getLocale(language), { month: 'short', year: 'numeric' })}`
    }, [view, currentDate, language])

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className="p-2 bg-primary/10 text-primary rounded-xl">
                        <CalendarIcon className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-black text-foreground capitalize">{title}</h1>
                        <p className="text-muted-foreground mt-1">{t('calendar.subtitle')}</p>
                    </div>
                </div>

                <div className="flex items-center gap-4 bg-card p-1.5 rounded-2xl shadow-sm border border-border">
                    <div className="flex items-center border-r border-border pr-2 mr-2">
                        <button
                            onClick={() => setView('day')}
                            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${view === 'day' ? 'bg-blue-600 text-white shadow-md' : 'text-muted-foreground hover:bg-muted'}`}
                        >
                            {t('calendar.views.day')}
                        </button>
                        <button
                            onClick={() => setView('week')}
                            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${view === 'week' ? 'bg-blue-600 text-white shadow-md' : 'text-muted-foreground hover:bg-muted'}`}
                        >
                            {t('calendar.views.week')}
                        </button>
                        <button
                            onClick={() => setView('month')}
                            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${view === 'month' ? 'bg-blue-600 text-white shadow-md' : 'text-muted-foreground hover:bg-muted'}`}
                        >
                            {t('calendar.views.month')}
                        </button>
                    </div>

                    <div className="flex items-center gap-1">
                        <button onClick={() => navigate(-1)} className="p-2 hover:bg-muted rounded-xl transition-colors">
                            <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1 text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/5 rounded-lg">
                            {t('calendar.today')}
                        </button>
                        <button onClick={() => navigate(1)} className="p-2 hover:bg-muted rounded-xl transition-colors">
                            <ChevronRight className="h-5 w-5" />
                        </button>
                    </div>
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

            {/* Calendar Views */}
            <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                {view === 'month' ? (
                    <>
                        {/* Weekday Headers */}
                        <div className="grid grid-cols-7 gap-2 mb-2">
                            {weekDays.map((day) => (
                                <div key={day} className="text-center font-bold text-muted-foreground text-sm py-2 uppercase tracking-widest">
                                    {t(`calendar.weekdays.${day}` as any)}
                                </div>
                            ))}
                        </div>

                        {/* Calendar Days */}
                        <div className="grid grid-cols-7 gap-2">
                            {emptyDays.map((_, idx) => (
                                <div key={`empty-${idx}`} className="aspect-square bg-muted/5 rounded-xl border border-dashed border-border/50" />
                            ))}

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
                                            aspect-square border rounded-xl p-2 hover:border-primary/50 transition-all cursor-pointer hover:shadow-md group relative
                                            ${isToday ? 'border-primary border-2 bg-primary/5' : 'border-border'}
                                        `}
                                    >
                                        <div className="h-full flex flex-col">
                                            <div className={`text-sm font-bold mb-1 ${isToday ? 'text-primary' : 'text-foreground'}`}>
                                                {day}
                                            </div>

                                            <div className="flex-1 space-y-1 overflow-y-auto max-h-[120px] custom-scrollbar">
                                                {dayEvents.map((event) => {
                                                    // REGLA DE ORO: Si tiene treatment_id, es ROJO (physiotherapy) sí o sí
                                                    const effectiveType = event.treatment_id ? 'physiotherapy' : event.event_type;
                                                    const eventType = EVENT_TYPES[effectiveType as keyof typeof EVENT_TYPES] || EVENT_TYPES.event

                                                    return (
                                                        <div
                                                            key={event.id}
                                                            onClick={(e) => handleEventClick(e, event)}
                                                            className={`text-[10px] px-1.5 py-0.5 rounded truncate ${eventType.lightBg} ${eventType.textColor} font-bold hover:brightness-95 transition-all border-l-2 ${eventType.bgColor.replace('bg-', 'border-')}`}
                                                            title={event.title}
                                                        >
                                                            {event.event_time && <span className="mr-1 opacity-70">{event.event_time.slice(0, 5)}</span>}
                                                            {/* LÓGICA PERSONALIZADA DE VISUALIZACIÓN */}
                                                            {(() => {
                                                                if (event.event_type === 'physiotherapy') {
                                                                    // Fisioterapia: Solo nombre del jugador
                                                                    return event.player?.name || event.title
                                                                }
                                                                if (event.event_type === 'team_training') {
                                                                    // Entrenamiento: Título (Tipo de sesión)
                                                                    return event.title
                                                                }
                                                                // Resto de eventos
                                                                return event.is_team_event ? `👥 ${t('calendar.full_team')}` : event.player?.name.split(' ')[0] || event.title
                                                            })()}
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </>
                ) : view === 'week' ? (
                    <div className="grid grid-cols-7 gap-4">
                        {weekDays.map((dayKey, idx) => {
                            const start = new Date(currentDate)
                            const currentDayIdx = start.getDay()
                            const diff = start.getDate() - currentDayIdx + (currentDayIdx === 0 ? -6 : 1)
                            const date = new Date(start.setDate(diff + idx))
                            const dayNum = date.getDate()
                            const dayEvents = events.filter(e => e.event_date === date.toISOString().split('T')[0])
                            const isToday = date.toDateString() === new Date().toDateString()

                            return (
                                <div key={dayKey} className={`flex flex-col min-h-[400px] rounded-2xl border ${isToday ? 'border-primary bg-primary/5' : 'border-border bg-muted/10'}`}>
                                    <div className={`p-4 text-center border-b ${isToday ? 'border-primary/20 bg-primary/10' : 'border-border bg-muted/20'} rounded-t-2xl`}>
                                        <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${isToday ? 'text-primary' : 'text-muted-foreground'}`}>
                                            {t(`calendar.weekdays.${dayKey}` as any)}
                                        </p>
                                        <p className={`text-2xl font-black ${isToday ? 'text-primary' : 'text-foreground'}`}>
                                            {dayNum}
                                        </p>
                                    </div>
                                    <div className="flex-1 p-2 space-y-2 overflow-y-auto">
                                        {dayEvents.map(event => {
                                            // REGLA DE ORO: Si tiene treatment_id, es ROJO (physiotherapy) sí o sí
                                            const effectiveType = event.treatment_id ? 'physiotherapy' : event.event_type;
                                            const eventType = EVENT_TYPES[effectiveType as keyof typeof EVENT_TYPES] || EVENT_TYPES.event
                                            return (
                                                <div
                                                    key={event.id}
                                                    onClick={(e) => handleEventClick(e, event)}
                                                    className={`p-2.5 rounded-xl border-l-[3px] shadow-sm cursor-pointer hover:shadow-md transition-all ${eventType.lightBg} ${eventType.textColor} ${eventType.bgColor.replace('bg-', 'border-')}`}
                                                >
                                                    <div className="text-[10px] font-black opacity-60 mb-1 flex items-center gap-1">
                                                        <eventType.icon className="w-3 h-3" />
                                                        {event.event_time?.slice(0, 5) || '--:--'}
                                                    </div>
                                                    <p className="text-xs font-bold leading-tight line-clamp-2">
                                                        {event.title}
                                                    </p>
                                                    <div className="flex items-center justify-between mt-1">
                                                        <p className="text-[9px] font-bold uppercase opacity-60 truncate">
                                                            {event.is_team_event ? t('calendar.full_team') : event.player?.name}
                                                        </p>
                                                        {event.staff && (
                                                            <p className="text-[9px] font-bold opacity-40 italic">
                                                                {event.staff.first_name}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                        <button
                                            onClick={() => {
                                                setSelectedDate(date)
                                                setSelectedEvent(null)
                                                setModalOpen(true)
                                            }}
                                            className="w-full py-2 border-2 border-dashed border-border rounded-xl text-muted-foreground hover:text-primary hover:border-primary/30 transition-all flex items-center justify-center"
                                        >
                                            <Plus className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                ) : (
                    // Day view (agenda style)
                    <div className="space-y-4 max-w-2xl mx-auto">
                        <div className="flex items-center justify-between mb-8">
                            <h2 className="text-2xl font-black text-foreground">{t('calendar.plan_of_the_day')}</h2>
                            <button
                                onClick={() => {
                                    setSelectedDate(currentDate)
                                    setSelectedEvent(null)
                                    setModalOpen(true)
                                }}
                                className="flex items-center gap-2 bg-primary text-white px-6 py-2.5 rounded-2xl font-bold shadow-lg shadow-primary/20 hover:scale-105 transition-all"
                            >
                                <Plus className="w-5 h-5" />
                                {t('calendar.add_event')}
                            </button>
                        </div>

                        {events.length === 0 ? (
                            <div className="text-center py-20 bg-muted/20 rounded-[2rem] border-2 border-dashed border-border">
                                <CalendarIcon className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                                <p className="text-muted-foreground font-bold">{t('calendar.no_events_today')}</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {[...events].sort((a, b) => (a.event_time || '').localeCompare(b.event_time || '')).map((event) => {
                                    // REGLA DE ORO: Si tiene treatment_id, es ROJO (physiotherapy) sí o sí
                                    const effectiveType = event.treatment_id ? 'physiotherapy' : event.event_type;
                                    const eventType = EVENT_TYPES[effectiveType as keyof typeof EVENT_TYPES] || EVENT_TYPES.event
                                    const Icon = eventType.icon
                                    return (
                                        <div
                                            key={event.id}
                                            onClick={(e) => handleEventClick(e, event)}
                                            className={`flex items-center gap-4 p-4 rounded-[1.5rem] border-l-8 cursor-pointer hover:shadow-lg transition-all ${eventType.lightBg} ${eventType.bgColor.replace('bg-', 'border-')}`}
                                        >
                                            <div className="w-16 flex flex-col items-center justify-center border-r border-black/5 pr-4">
                                                <span className="text-lg font-black text-foreground leading-none">{event.event_time?.slice(0, 5) || '--:--'}</span>
                                                <span className="text-[10px] font-black uppercase opacity-40">{t('calendar.hours_abbr')}</span>
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-0.5">
                                                    <Icon className={`w-4 h-4 ${eventType.textColor}`} />
                                                    <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${eventType.textColor}`}>{t(`calendar.types.${event.event_type}` as any)}</span>
                                                </div>
                                                <h4 className="font-black text-lg text-foreground leading-tight">{event.title}</h4>
                                                <div className="flex items-center gap-3 mt-1">
                                                    <div className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
                                                        <Users className="w-3.5 h-3.5" />
                                                        {event.is_team_event ? t('calendar.entire_team') : event.player?.name}
                                                    </div>
                                                    {event.location && (
                                                        <div className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
                                                            <CalendarIcon className="w-3.5 h-3.5" />
                                                            {event.location}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <ChevronRight className="w-6 h-6 opacity-20" />
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                )}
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
