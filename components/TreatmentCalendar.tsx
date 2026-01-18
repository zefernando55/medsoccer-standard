'use client'

import { useState, useMemo } from 'react'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock } from 'lucide-react'

interface TreatmentCalendarProps {
    treatments: any[]
    view: 'week' | 'month' | 'day' | 'all'
    onDateClick: (date: string) => void
    onEventClick: (treatment: any) => void
}

export default function TreatmentCalendar({ treatments, view: externalView, onDateClick, onEventClick }: TreatmentCalendarProps) {
    const [baseDate, setBaseDate] = useState(new Date())

    const calendarView = externalView === 'all' ? 'month' : externalView

    const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate()

    const getDates = () => {
        const dates = []
        const year = baseDate.getFullYear()
        const month = baseDate.getMonth()

        if (calendarView === 'month') {
            const days = getDaysInMonth(year, month)
            for (let i = 1; i <= days; i++) {
                dates.push(new Date(year, month, i))
            }
        } else if (calendarView === 'week') {
            const startOfWeek = new Date(baseDate)
            const day = startOfWeek.getDay()
            const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1) // Adjust when day is sunday
            startOfWeek.setDate(diff)

            for (let i = 0; i < 7; i++) {
                const d = new Date(startOfWeek)
                d.setDate(startOfWeek.getDate() + i)
                dates.push(d)
            }
        } else {
            // Day View
            return [new Date(baseDate)]
        }
        return dates
    }

    const dates = getDates()

    // --- Data Grouping ---
    const getTreatmentsForDate = (date: Date) => {
        const dStr = date.toISOString().split('T')[0]
        return treatments.filter(t => t.treatment_date.startsWith(dStr))
    }

    // --- Navigation ---
    const handlePrev = () => {
        const newDate = new Date(baseDate)
        if (calendarView === 'week') newDate.setDate(newDate.getDate() - 7)
        else if (calendarView === 'day') newDate.setDate(newDate.getDate() - 1)
        else newDate.setMonth(newDate.getMonth() - 1)
        setBaseDate(newDate)
    }

    const handleNext = () => {
        const newDate = new Date(baseDate)
        if (calendarView === 'week') newDate.setDate(newDate.getDate() + 7)
        else if (calendarView === 'day') newDate.setDate(newDate.getDate() + 1)
        else newDate.setMonth(newDate.getMonth() + 1)
        setBaseDate(newDate)
    }

    const title = useMemo(() => {
        const locale = 'es-ES'
        if (calendarView === 'day') return baseDate.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        if (calendarView === 'month') return baseDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' })

        const start = dates[0]
        const end = dates[dates.length - 1]
        // Safe check
        if (!start || !end) return ''

        if (start.getMonth() === end.getMonth()) {
            return `${start.getDate()} - ${end.getDate()} ${start.toLocaleDateString(locale, { month: 'long' })}`
        }
        return `${start.getDate()} ${start.toLocaleDateString(locale, { month: 'short' })} - ${end.getDate()} ${end.toLocaleDateString(locale, { month: 'short' })}`
    }, [calendarView, baseDate, dates])

    // --- Day View Helpers ---
    const hours = Array.from({ length: 13 }, (_, i) => i + 8) // 8:00 to 20:00

    return (
        <div className="card bg-card shadow-sm border border-border rounded-xl overflow-hidden mb-6">
            <div className={`p-4 border-b border-border flex ${calendarView === 'day' ? 'flex-col sm:flex-row' : ''} justify-between items-center gap-4`}>
                <div className="flex items-center gap-2">
                    <div className="p-2 bg-primary/10 text-primary rounded-lg">
                        <CalendarIcon className="w-4 h-4" />
                    </div>
                    <h2 className="font-bold text-foreground">Calendario de Sesiones</h2>
                </div>

                <div className="flex items-center gap-2">
                    <button onClick={handlePrev} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground">
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-bold text-foreground min-w-[140px] text-center capitalize">
                        {title}
                    </span>
                    <button onClick={handleNext} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground">
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {calendarView === 'day' ? (
                // --- DAY VIEW RENDER (FIXED FOR CONCURRENCY) ---
                <div className="overflow-y-auto max-h-[600px] custom-scrollbar bg-card/50">
                    <div className="relative min-w-[600px] p-4">
                        {hours.map(hour => (
                            <div key={hour} className="flex border-b border-border min-h-[80px] group">
                                {/* Time Label */}
                                <div className="w-16 text-right pr-4 text-xs font-bold text-muted-foreground/50 py-2 -mt-2">
                                    {`${hour}:00`}
                                </div>
                                {/* Slot */}
                                <div
                                    className="flex-1 border-l border-border hover:bg-primary/5 transition-colors relative min-h-[80px] p-1 flex flex-wrap gap-2 content-start"
                                    onClick={() => onDateClick(`${baseDate.toISOString().split('T')[0]}T${hour.toString().padStart(2, '0')}:00`)}
                                >
                                    {/* Render Events for this hour */}
                                    {getTreatmentsForDate(baseDate)
                                        .filter(t => {
                                            const h = parseInt(t.treatment_time.split(':')[0])
                                            return h === hour
                                        })
                                        .map(t => (
                                            <div
                                                key={t.id}
                                                onClick={(e) => { e.stopPropagation(); onEventClick(t) }}
                                                className={`
                                                    min-w-[180px] flex-1 max-w-[300px]
                                                    p-2 rounded-lg border-l-4 shadow-sm cursor-pointer hover:shadow-md transition-all flex flex-col justify-center
                                                    ${t.treatment_type === 'lesion'
                                                        ? 'bg-red-500/10 border-red-500 text-red-500'
                                                        : 'bg-blue-500/10 border-blue-500 text-blue-500'
                                                    }
                                                `}
                                            >
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="font-bold text-xs">{t.treatment_time.slice(0, 5)}</span>
                                                    <div className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold ml-auto max-w-fit ${t.treatment_type === 'lesion' ? 'bg-rose-500/20 text-rose-500' : 'bg-primary/20 text-primary'}`}>
                                                        {t.treatment_type === 'lesion' ? 'Lesión' : 'Prev'}
                                                    </div>
                                                </div>
                                                <div className="font-bold text-sm truncate">{t.player?.name}</div>
                                                <div className="flex items-center gap-1 opacity-80 text-[10px] truncate">
                                                    <span>{t.technique}</span>
                                                    {t.staff_id && <span className="text-muted-foreground ml-1">• {t.staff?.first_name || 'Fisio'}</span>}
                                                </div>
                                            </div>
                                        ))
                                    }
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <>
                    <div className={`grid ${calendarView === 'month' ? 'grid-cols-7' : 'grid-cols-7'} divide-x divide-border border-b border-border bg-muted/50`}>
                        {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => (
                            <div key={d} className="p-2 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                {d}
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-7 divide-x divide-y divide-border">
                        {calendarView === 'month' && Array.from({ length: (dates[0].getDay() + 6) % 7 }).map((_, i) => (
                            <div key={`empty-${i}`} className="bg-muted/10 min-h-[100px]" />
                        ))}

                        {dates.map(date => {
                            const dayTreatments = getTreatmentsForDate(date)
                            const isToday = date.toDateString() === new Date().toDateString()

                            return (
                                <div
                                    key={date.toString()}
                                    className={`min-h-[120px] p-2 hover:bg-primary/5 transition-colors cursor-pointer group relative ${isToday ? 'bg-primary/10' : ''}`}
                                    onClick={() => onDateClick(date.toISOString().split('T')[0])}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <span className={`
                                    text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full
                                    ${isToday ? 'bg-primary text-primary-foreground' : 'text-muted-foreground group-hover:bg-muted'}
                                `}>
                                            {date.getDate()}
                                        </span>
                                        {dayTreatments.length > 0 && (
                                            <span className="text-[10px] bg-muted text-muted-foreground px-1.5 rounded-full font-medium">
                                                {dayTreatments.length}
                                            </span>
                                        )}
                                    </div>

                                    <div className="space-y-1">
                                        {dayTreatments.map(t => (
                                            <div
                                                key={t.id}
                                                onClick={(e) => { e.stopPropagation(); onEventClick(t) }}
                                                className={`
                                            p-1.5 rounded border border-l-2 text-[10px] font-medium truncate cursor-pointer shadow-sm hover:shadow-md transition-all
                                            ${t.treatment_type === 'lesion'
                                                        ? 'bg-red-500/10 text-red-500 border-red-500/20 border-l-red-500'
                                                        : 'bg-blue-500/10 text-blue-500 border-blue-500/20 border-l-blue-500'
                                                    }
                                        `}
                                                title={`${t.player?.name} - ${t.technique}\n${t.notes || ''}`}
                                            >
                                                <div className="font-bold truncate">{t.player?.name}</div>
                                                <div className="flex items-center gap-1 opacity-80 text-[9px]">
                                                    <Clock className="w-3 h-3" />
                                                    {t.treatment_time ? t.treatment_time.slice(0, 5) : '--:--'}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Hover Add Button */}
                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none">
                                        <span className="bg-card text-foreground text-xs font-bold px-2 py-1 rounded shadow-sm border border-border pointer-events-auto">
                                            +
                                        </span>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </>
            )}
        </div>
    )
}
