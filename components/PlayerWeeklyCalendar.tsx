'use client'

import { useState, useMemo, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, User, Target, Info, Edit3, Check, X, Plus, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/I18nContext'

interface PlayerWeeklyCalendarProps {
    playerId: string
    sessions: any[]
    treatments: any[]
    calendarEvents?: any[]
    rpeLogs?: any[]
    userRole?: string
}

const STAFF_ROLES = ['admin', 'owner', 'superadmin', 'fisio', 'fisioterapeuta', 'physiotherapist', 'medico', 'doctor', 'staff', 'readaptador', 'readaptation']

export default function PlayerWeeklyCalendar({ playerId, sessions, treatments, calendarEvents = [], rpeLogs = [], userRole }: PlayerWeeklyCalendarProps) {
    useEffect(() => {
        console.log('PlayerWeeklyCalendar role:', userRole)
    }, [userRole])
    const [currentDate, setCurrentDate] = useState(new Date())
    const [updatingRpe, setUpdatingRpe] = useState<any>(null)
    const [deletingEvent, setDeletingEvent] = useState<any>(null)
    const [rpeValue, setRpeValue] = useState(5)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    const supabase = createClient()
    const router = useRouter()
    const { t } = useI18n()

    // --- Navigation ---
    const startOfWeek = useMemo(() => {
        const d = new Date(currentDate)
        const day = d.getDay()
        const diff = d.getDate() - day + (day === 0 ? -6 : 1) // Start on Monday
        return new Date(d.setDate(diff))
    }, [currentDate])

    const weekDays = useMemo(() => {
        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date(startOfWeek)
            d.setDate(startOfWeek.getDate() + i)
            return d
        })
    }, [startOfWeek])

    const navigateWeek = (direction: number) => {
        const d = new Date(currentDate)
        d.setDate(d.getDate() + (direction * 7))
        setCurrentDate(d)
    }

    const resetToToday = () => setCurrentDate(new Date())

    // --- Data Processing ---
    const eventsByDay = useMemo(() => {
        const grouped: Record<string, any[]> = {}

        // Create a set of linked event IDs to avoid duplicates
        const linkedEventIds = new Set()
        sessions.forEach(s => { if (s.event_id) linkedEventIds.add(s.event_id) })
        treatments.forEach(t => { if (t.event_id) linkedEventIds.add(t.event_id) })

        // 1. Add Calendar Events (only if not already represented by a session/treatment)
        calendarEvents.forEach(e => {
            // Skip if this event is already a registered session or treatment
            if (linkedEventIds.has(e.id)) return

            const dateStr = e.event_date.split('T')[0]
            if (!grouped[dateStr]) grouped[dateStr] = []

            let type = 'team'
            let color = 'bg-emerald-500'
            let label = t('players.detail.group_session')

            if (e.event_type === 'physiotherapy') {
                type = 'treatment'
                color = 'bg-red-500'
                label = t('nav.treatments') || 'Tratamiento'
            } else if (e.event_type === 'prevention') {
                type = 'prevention'
                color = 'bg-primary/50'
                label = t('players.detail.prevention') || 'Prevención'
            } else if (e.event_type === 'readaptation') {
                type = 'readaptation'
                color = 'bg-orange-500'
                label = t('players.detail.readaptation') || 'Readaptación'
            }

            grouped[dateStr].push({
                ...e,
                idStr: `event-${e.id}`,
                time: e.event_time?.substring(0, 5) || '10:00',
                title: e.title || label,
                type,
                color,
                staffName: 'Cuerpo Técnico'
            })
        })

        // 2. Filter individual sessions for this week
        sessions.forEach(s => {
            const dateStr = s.session_date.split('T')[0]
            if (!grouped[dateStr]) grouped[dateStr] = []

            let type = 'prevention'
            let color = 'bg-primary/50'
            let label = 'Prevención'

            if (s.session_type === 'readaptation') {
                type = 'readaptation'
                color = 'bg-orange-500'
                label = t('players.detail.readaptation')
            } else if (s.work_type?.includes('grupal')) {
                type = 'team'
                color = 'bg-emerald-500'
                label = t('players.detail.group_session')
            }

            grouped[dateStr].push({
                ...s,
                idStr: `session-${s.id}`,
                time: s.session_time || '10:00',
                title: s.objective || label,
                type,
                color,
                staffName: s.staff ? `${s.staff.first_name} ${s.staff.last_name || ''}` : 'Personal Técnico'
            })
        })

        // 3. Filter treatments for this week
        treatments.forEach(t => {
            const dateStr = t.treatment_date.split('T')[0]
            if (!grouped[dateStr]) grouped[dateStr] = []

            grouped[dateStr].push({
                ...t,
                idStr: `treatment-${t.id}`,
                time: t.treatment_time || '12:00',
                title: t.technique || 'Tratamiento',
                type: 'treatment',
                color: 'bg-red-500',
                staffName: t.staff?.first_name ? `${t.staff.first_name} ${t.staff.last_name || ''}` : (t.profiles?.full_name || 'Fisioterapeuta')
            })
        })

        // 4. Enrich with RPE logs where missing
        Object.keys(grouped).forEach(day => {
            grouped[day] = grouped[day].map((event: any) => {
                if (event.type !== 'treatment' && !event.rpe) {
                    // Try to find in rpeLogs
                    // In rpe_logs, session_id refers to the calendar_event.id
                    const log = rpeLogs.find(l => 
                        l.session_id === event.id || 
                        l.session_id === (event.event_id) ||
                        (l.player_id === playerId && l.calendar_events?.event_date === day && l.calendar_events?.event_time?.substring(0, 5) === event.time)
                    )
                    if (log) {
                        return { ...event, rpe: log.rpe_value }
                    }
                }
                return event
            })
        })

        // Sort each day by time
        Object.keys(grouped).forEach(day => {
            grouped[day].sort((a, b) => (a.time || '').localeCompare(b.time || ''))
        })

        return grouped
    }, [sessions, treatments, calendarEvents, t])

    const handleRpeSubmit = async () => {
        if (!updatingRpe) return
        setIsSubmitting(true)
        try {
            const { error } = await supabase
                .from('sessions')
                .update({ rpe: rpeValue })
                .eq('id', updatingRpe.id)
                .select() // For refresh certainty

            if (error) throw error

            router.refresh()
            setUpdatingRpe(null)
        } catch (e) {
            alert(t('common.error') + ': ' + t('common.loading')) // Generic error
        } finally {
            setIsSubmitting(false)
        }
    }
    const handleDeleteEvent = async () => {
        if (!deletingEvent) return
        setIsSubmitting(true)
        try {
            const isSession = deletingEvent.idStr.startsWith('session')
            const isTreatment = deletingEvent.idStr.startsWith('treatment')
            const isEvent = deletingEvent.idStr.startsWith('event')

            const now = new Date().toISOString()

            if (isSession) {
                const { error: err } = await supabase.from('sessions').update({ deleted_at: now }).eq('id', deletingEvent.id)
                if (err) throw err
                if (deletingEvent.event_id) {
                    await supabase.from('calendar_events').update({ deleted_at: now }).eq('id', deletingEvent.event_id)
                }
            } else if (isTreatment) {
                const { error: err } = await supabase.from('treatments').update({ deleted_at: now }).eq('id', deletingEvent.id)
                if (err) throw err
                if (deletingEvent.event_id) {
                    await supabase.from('calendar_events').update({ deleted_at: now }).eq('id', deletingEvent.event_id)
                }
            } else if (isEvent) {
                const { error: err } = await supabase.from('calendar_events').update({ deleted_at: now }).eq('id', deletingEvent.id)
                if (err) throw err
                if (deletingEvent.session_id) {
                    await supabase.from('sessions').update({ deleted_at: now }).eq('id', deletingEvent.session_id)
                }
                if (deletingEvent.treatment_id) {
                    await supabase.from('treatments').update({ deleted_at: now }).eq('id', deletingEvent.treatment_id)
                }
            }

            router.refresh()
            setDeletingEvent(null)
        } catch (e: any) {
            console.error('Error deleting event:', e)
            alert(t('common.error') + ': ' + (e.message || 'Unknown error'))
        } finally {
            setIsSubmitting(false)
        }
    }

    const weekTitle = `${weekDays[0].toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} - ${weekDays[6].toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}`

    return (
        <div className="card bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-xl overflow-visible">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row justify-between items-center gap-4 bg-slate-50/50 dark:bg-zinc-800/30">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                        <CalendarIcon className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-foreground">{t('calendar.title') || 'Agenda Semanal'}</h3>
                        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{weekTitle}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 bg-white dark:bg-zinc-800 p-1.5 rounded-2xl shadow-sm border border-slate-100 dark:border-zinc-700">
                    <button type="button" onClick={() => navigateWeek(-1)} className="p-2 hover:bg-slate-100 dark:hover:bg-zinc-700 rounded-xl transition-colors text-slate-500">
                        <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button type="button" onClick={resetToToday} className="px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/5 rounded-xl transition-colors">
                        {t('calendar.today' as any) || 'Hoy'}
                    </button>
                    <button type="button" onClick={() => navigateWeek(1)} className="p-2 hover:bg-slate-100 dark:hover:bg-zinc-700 rounded-xl transition-colors text-slate-500">
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-zinc-800">
                {weekDays.map((day, idx) => {
                    const dateStr = day.toISOString().split('T')[0]
                    const isToday = dateStr === new Date().toISOString().split('T')[0]
                    const dayEvents = eventsByDay[dateStr] || []

                    return (
                        <div key={idx} className={`min-h-[220px] flex flex-col ${isToday ? 'bg-primary/[0.02] dark:bg-primary/[0.05]' : ''}`}>
                            {/* Day Header */}
                            <div className={`p-4 text-center border-b border-slate-100 dark:border-zinc-800 ${isToday ? 'bg-primary/5 dark:bg-primary/10' : ''}`}>
                                <p className={`text-[10px] font-black uppercase tracking-[0.2em] mb-1 ${isToday ? 'text-primary' : 'text-muted-foreground'}`}>
                                    {mounted ? t(`calendar.weekdays.${['sun', 'mon', 'tue', 'wed', 'thu', 'vie', 'sat'][day.getDay()]}` as any) : ''}
                                </p>
                                <p className={`text-xl font-black ${isToday ? 'text-primary' : 'text-foreground'}`}>
                                    {day.getDate()}
                                </p>
                            </div>

                            {/* Events List */}
                            <div className="flex-1 p-3 space-y-2 border-b border-slate-50 dark:border-zinc-800/50">
                                {dayEvents.map((event) => (
                                    <div key={event.idStr} className="group relative">
                                        <div className={`
                                            p-2.5 rounded-xl border-l-[3px] shadow-sm transition-all duration-200 cursor-default
                                            ${event.type === 'readaptation' ? 'bg-orange-50 border-orange-500 hover:bg-orange-100' :
                                                event.type === 'prevention' ? 'bg-primary/5 border-primary/50 hover:bg-blue-100' :
                                                    event.type === 'team' ? 'bg-emerald-50 border-emerald-500 hover:bg-emerald-100' :
                                                        'bg-red-50 border-red-500 hover:bg-red-100'}
                                            dark:bg-opacity-10 dark:hover:bg-opacity-20
                                        `}>
                                            <div className="flex flex-col gap-1">
                                                <span className="text-[10px] font-black opacity-60 flex items-center gap-1">
                                                    <Clock className="w-3 h-3" />
                                                    {event.time}
                                                </span>
                                                <p className="text-[11px] font-bold leading-tight line-clamp-2 text-slate-800 dark:text-zinc-200">
                                                    {event.title}
                                                </p>
                                            </div>

                                            {/* Floating Popover on Hover */}
                                            <div className={`
                                                invisible group-hover:visible opacity-0 group-hover:opacity-100
                                                absolute z-[100] ${idx > 3 ? 'right-0' : 'left-0'} top-full mt-1 w-64 p-4
                                                bg-white dark:bg-zinc-800 rounded-2xl shadow-2xl border border-slate-100 dark:border-zinc-700
                                                transition-all duration-300 transform translate-y-2 group-hover:translate-y-0
                                                pointer-events-auto
                                            `}>
                                                {/* Tooltip Triangle */}
                                                <div className={`absolute ${idx > 3 ? 'right-4' : 'left-4'} bottom-full border-[6px] border-transparent border-b-white dark:border-b-zinc-800`} />

                                                <div className="space-y-3">
                                                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-700">
                                                        <div className="flex items-center gap-2">
                                                            <div className={`w-2 h-2 rounded-full ${event.color}`} />
                                                            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                                                {event.type === 'treatment' ? t('nav.treatments') : (event.session_type === 'readaptation' ? t('players.detail.readaptation') : t('nav.sessions'))}
                                                            </span>
                                                        </div>
                                                        {event.type !== 'treatment' && (
                                                            <div className={`flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${!event.rpe ? 'bg-red-100 text-red-700' :
                                                                event.rpe <= 3 ? 'bg-emerald-100 text-emerald-700' :
                                                                    event.rpe <= 7 ? 'bg-amber-100 text-amber-700' :
                                                                        'bg-red-100 text-red-700'
                                                                }`}>
                                                                {event.rpe ? <Check className="w-2.5 h-2.5" /> : null}
                                                                RPE: {event.rpe || 'N/A'}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                                                        <Clock className="w-3.5 h-3.5 text-primary" />
                                                        {event.time}
                                                    </div>

                                                    <div className="flex items-start gap-2 text-xs">
                                                        <User className="w-3.5 h-3.5 text-primary shrink-0" />
                                                        <span className="font-semibold text-foreground leading-tight">
                                                            {event.staffName}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-start gap-2 text-[11px]">
                                                        <Target className="w-3.5 h-3.5 text-primary shrink-0" />
                                                        <p className="text-muted-foreground leading-snug">
                                                            {event.objective || event.notes || t('load.no_data')}
                                                        </p>
                                                    </div>

                                                    {event.type !== 'treatment' && (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setUpdatingRpe(event);
                                                                setRpeValue(event.rpe || 5);
                                                            }}
                                                            className={`w-full mt-2 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border
                                                                ${event.rpe
                                                                    ? 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                                                                    : 'bg-red-50 hover:bg-red-100 text-red-600 border-red-100 animate-pulse'}
                                                            `}
                                                        >
                                                            {event.rpe ? <Edit3 className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                                                            {event.rpe ? t('common.edit') + ' RPE' : t('common.create') + ' RPE'}
                                                        </button>
                                                    )}

                                                    {/* Delete Button (Only for staff on Web) */}
                                                    {STAFF_ROLES.includes(userRole || '') && (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setDeletingEvent(event);
                                                            }}
                                                            className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border border-red-100 text-red-500 hover:bg-red-50"
                                                        >
                                                            <Trash2 className="w-3 h-3" />
                                                            {t('common.delete') || 'Eliminar'}
                                                        </button>
                                                    )}

                                                    {(event.facility || event.body_zone) && (
                                                        <div className="flex items-start gap-2 text-[10px] pt-2 border-t border-slate-100 dark:border-zinc-700">
                                                            <Info className="w-3 h-3 text-slate-400 shrink-0" />
                                                            <span className="text-slate-500 font-medium">
                                                                {event.facility || event.body_zone}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {dayEvents.length === 0 && (
                                    <div className="h-full flex items-center justify-center opacity-10 py-10">
                                        <CalendarIcon className="w-8 h-8 text-slate-300" />
                                    </div>
                                )}
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Legend */}
            <div className="px-6 py-4 bg-slate-50/50 dark:bg-zinc-800/30 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap gap-6 justify-center">
                <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t('players.detail.readaptation')}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-primary/50" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t('players.detail.prevention')}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t('players.detail.group_session')}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t('nav.treatments')}</span>
                </div>
            </div>

            {/* RPE MODAL */}
            {updatingRpe && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                                <Edit3 className="w-5 h-5 text-red-600" />
                                RPE de Sesión
                            </h3>
                            <button onClick={() => setUpdatingRpe(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-full"><X className="w-5 h-5" /></button>
                        </div>

                        <div className="space-y-6">
                            <div className="text-center py-4">
                                <div className={`text-6xl font-black mb-2
                                     ${rpeValue <= 3 ? 'text-green-500' : rpeValue <= 7 ? 'text-yellow-500' : 'text-red-600'}
                                `}>
                                    {rpeValue}
                                </div>
                                <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">
                                    Nivel de Esfuerzo
                                </p>
                            </div>

                            <input
                                type="range"
                                min="1" max="10" step="1"
                                className="w-full h-2 bg-slate-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-red-600"
                                value={rpeValue}
                                onChange={(e) => setRpeValue(parseInt(e.target.value))}
                            />

                            <div className="p-4 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-100 dark:border-zinc-700">
                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">Sesión</p>
                                <p className="text-sm font-bold text-foreground">{updatingRpe.title}</p>
                                <p className="text-xs text-muted-foreground mt-1">{new Date(updatingRpe.session_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</p>
                            </div>
                        </div>

                        <div className="mt-8 space-y-3">
                            <button
                                onClick={handleRpeSubmit}
                                disabled={isSubmitting}
                                className="w-full btn bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-bold shadow-lg shadow-red-200 dark:shadow-red-900/20 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {isSubmitting ? t('common.loading') : t('common.save') + ' RPE'}
                            </button>

                            {/* Staff Delete Option */}
                            {STAFF_ROLES.includes(userRole || '') && (
                                <button
                                    onClick={() => {
                                        setUpdatingRpe(null);
                                        setDeletingEvent(updatingRpe);
                                    }}
                                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-bold text-red-500 hover:bg-red-50 transition-all"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    {t('common.delete') || 'Eliminar'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* DELETE MODAL */}
            {deletingEvent && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95 border border-red-100">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                                <Trash2 className="w-5 h-5 text-red-600" />
                                {t('common.delete') || 'Eliminar'}
                            </h3>
                            <button onClick={() => setDeletingEvent(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-full"><X className="w-5 h-5" /></button>
                        </div>

                        <div className="space-y-4">
                            <p className="text-sm text-muted-foreground">
                                ¿Estás seguro de que deseas eliminar este evento <b>solo para este jugador</b>?
                                <br /><br />
                                Esta acción ocultará la sesión y evitará que se le pida el RPE.
                            </p>

                            <div className="p-4 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-100 dark:border-zinc-700">
                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">Sesión/Evento</p>
                                <p className="text-sm font-bold text-foreground">{deletingEvent.title}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 mt-8">
                            <button
                                onClick={() => setDeletingEvent(null)}
                                className="py-4 rounded-2xl font-bold text-sm bg-slate-100 text-slate-600 hover:bg-slate-200"
                            >
                                {t('common.cancel') || 'Cancelar'}
                            </button>
                            <button
                                onClick={handleDeleteEvent}
                                disabled={isSubmitting}
                                className="bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-bold shadow-lg shadow-red-200 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {isSubmitting ? t('common.loading') : t('common.delete') || 'Eliminar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
