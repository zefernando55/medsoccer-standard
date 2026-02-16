'use client'

import { useState, useMemo, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'

interface InjuryCalendarProps {
    injuries: any[]
    treatments?: any[]
    sessions?: any[]
    phases?: any[]
}

type ViewMode = 'week' | 'month' | 'year'

export default function InjuryCalendar({ injuries, treatments = [], sessions = [], phases = [] }: InjuryCalendarProps) {
    const { t, language } = useI18n()
    const [view, setView] = useState<ViewMode>('month')
    const [baseDate, setBaseDate] = useState(new Date())
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate()

    const getDates = () => {
        const dates = []
        const year = baseDate.getFullYear()
        const month = baseDate.getMonth()

        if (view === 'month') {
            const days = getDaysInMonth(year, month)
            for (let i = 1; i <= days; i++) {
                dates.push(new Date(year, month, i))
            }
        } else if (view === 'week') {
            const startOfWeek = new Date(baseDate)
            startOfWeek.setDate(baseDate.getDate() - baseDate.getDay() + 1)
            for (let i = 0; i < 7; i++) {
                const d = new Date(startOfWeek)
                d.setDate(startOfWeek.getDate() + i)
                dates.push(d)
            }
        } else if (view === 'year') {
            const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0)
            const days = isLeap ? 366 : 365
            for (let i = 0; i < days; i++) {
                const d = new Date(year, 0, 1)
                d.setDate(d.getDate() + i)
                dates.push(d)
            }
        }
        return dates
    }

    const dates = getDates()

    // --- Data Processing ---
    const activeInjuries = useMemo(() => {
        if (!injuries) return []
        const start = dates[0]
        const end = dates[dates.length - 1]

        const rangeStart = new Date(start).setHours(0, 0, 0, 0)
        const rangeEnd = new Date(end).setHours(23, 59, 59, 999)

        return injuries.filter(i => {
            const iStart = new Date(i.injury_date).getTime()
            const iEnd = i.actual_recovery_date ? new Date(i.actual_recovery_date).getTime() : new Date().getTime()
            return (iStart <= rangeEnd) && (iEnd >= rangeStart)
        })
    }, [injuries, dates])

    const rows = useMemo(() => {
        const grouped: Record<string, { player: any, injuries: any[] }> = {}
        activeInjuries.forEach(i => {
            if (!grouped[i.player_id]) {
                grouped[i.player_id] = { player: i.player || { name: t('common.unknown') }, injuries: [] }
            }
            grouped[i.player_id].injuries.push(i)
        })
        return Object.values(grouped).sort((a, b) => (a.player?.name || '').localeCompare(b.player?.name || ''))
    }, [activeInjuries])


    // --- Logic for Cell Content (Fixed Timezone) ---
    const getCellData = (playerInjuries: any[], date: Date) => {
        const time = date.getTime()
        const now = new Date().setHours(0, 0, 0, 0)

        // No future coloring
        if (time > now) return null

        const injury = playerInjuries.find(i => {
            // Parse YYYY-MM-DD to Local Midnight
            const [y, m, d] = i.injury_date.split('-').map(Number)
            const start = new Date(y, m - 1, d).setHours(0, 0, 0, 0)

            let end = 9999999999999
            if (i.actual_recovery_date) {
                const [ry, rm, rd] = i.actual_recovery_date.split('-').map(Number)
                end = new Date(ry, rm - 1, rd).setHours(23, 59, 59, 999)
            }

            return time >= start && time <= end
        })

        if (!injury) return null

        // Rule 3: Blank if competitive discharge is valid and reached
        const checkDate = (dStr: string | null) => {
            if (!dStr) return null
            const [y, m, d] = dStr.split('-').map(Number)
            return new Date(y, m - 1, d).setHours(0, 0, 0, 0)
        }
        const comp = checkDate(injury.competitive_discharge_date)
        if (comp && time >= comp) return null

        // Rule 1 & 2: Color from session or carry over
        // Find most recent session for this injury ON OR BEFORE this date
        const relevantSessions = sessions
            .filter(s => s.injury_id === injury.id)
            .sort((a, b) => new Date(a.session_date).getTime() - new Date(b.session_date).getTime())

        const lastSession = [...relevantSessions]
            .reverse()
            .find(s => {
                const sTime = new Date(s.session_date).setHours(0, 0, 0, 0)
                return sTime <= time
            })



        let phase = 'rehab'
        let color = 'bg-red-500/40 text-red-700'  // Rehabilitación - Rojo

        if (lastSession && lastSession.phase) {
            const p = lastSession.phase.toLowerCase()

            // Check against ALL possible phase names in ALL languages
            // Fase 4: Return to Competition (Azul)
            if (p.includes('competition') || p.includes('competición') || p.includes('competitiva') ||
                p.includes('compétition') || p.includes('конкуренц') || p.includes('vuelta a la competición') ||
                p.includes('return to comp') || p.includes('r. to comp')) {
                phase = 'comp'
                color = 'bg-primary/40 text-primary'
            }
            // Fase 3: Return to Training (Verde)
            else if (p.includes('training') || p.includes('entrenamiento') || p.includes('entraînement') ||
                p.includes('тренировк') || p.includes('vuelta al entrenamiento') ||
                p.includes('return to train') || p.includes('r. to train')) {
                phase = 'sport'
                color = 'bg-emerald-500/40 text-emerald-700'
            }
            // Fase 2: On Field Recovery (Amarillo)
            else if (p.includes('field') || p.includes('campo') || p.includes('terrain') ||
                p.includes('поле') || p.includes('readaptación en campo') ||
                p.includes('on field')) {
                phase = 'field'
                color = 'bg-yellow-500/40 text-yellow-700'
            }
            // Fase 1: Rehabilitación (Rojo) - default, ya está asignado arriba
        }

        // Treatments for the numeric indicator
        const sessionCount = [...treatments, ...sessions].filter(t => {
            const tDateStr = (t.treatment_date || t.session_date).split('T')[0]
            const [ty, tm, td] = tDateStr.split('-').map(Number)
            const tTime = new Date(ty, tm - 1, td).setHours(0, 0, 0, 0)
            return tTime === time && t.injury_id === injury.id
        }).length

        return { phase, color, sessionCount }
    }

    // --- Navigation ---
    const handlePrev = () => {
        const newDate = new Date(baseDate)
        if (view === 'week') newDate.setDate(newDate.getDate() - 7)
        if (view === 'month') newDate.setMonth(newDate.getMonth() - 1)
        if (view === 'year') newDate.setFullYear(newDate.getFullYear() - 1)
        setBaseDate(newDate)
    }

    const handleNext = () => {
        const newDate = new Date(baseDate)
        if (view === 'week') newDate.setDate(newDate.getDate() + 7)
        if (view === 'month') newDate.setMonth(newDate.getMonth() + 1)
        if (view === 'year') newDate.setFullYear(newDate.getFullYear() + 1)
        setBaseDate(newDate)
    }

    const title = useMemo(() => {
        const locale = language === 'es' ? 'es-ES' : language === 'en' ? 'en-US' : language === 'fr' ? 'fr-FR' : 'en-US'
        if (view === 'year') return baseDate.getFullYear().toString()
        if (view === 'month') return baseDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' })

        const start = dates[0]
        const end = dates[dates.length - 1]
        if (start.getMonth() === end.getMonth()) {
            return `${start.getDate()} - ${end.getDate()} ${start.toLocaleDateString(locale, { month: 'long' })}`
        }
        return `${start.getDate()} ${start.toLocaleDateString(locale, { month: 'short' })} - ${end.getDate()} ${end.toLocaleDateString(locale, { month: 'short' })}`
    }, [view, baseDate, dates, language])

    // --- Styles ---
    const isYear = view === 'year'

    // Remove px here for continuity
    const cellClass = isYear
        ? "p-0 text-center h-4 w-2 border-r border-border/30"
        : "px-0 py-1 border-b border-border/50 text-center h-10 w-10 relative"

    const contentClass = isYear
        ? "w-full h-full"
        : "w-full h-full flex items-center justify-center font-bold text-[10px] shadow-sm"

    return (
        <div className="card p-0 overflow-hidden bg-card shadow-sm border border-border rounded-xl mt-6">
            <div className="p-4 border-b border-border flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-2">
                    <div className="p-2 bg-primary/10 text-primary rounded-lg">
                        <CalendarIcon className="w-4 h-4" />
                    </div>
                    <h2 className="font-bold text-foreground">{t('calendar.title_injuries')}</h2>
                </div>

                <div className="flex items-center bg-muted/50 rounded-lg p-1">
                    {(['week', 'month', 'year'] as const).map(m => (
                        <button
                            key={m}
                            onClick={() => { setView(m); setBaseDate(new Date()) }}
                            className={`px-3 py-1 rounded-md text-xs font-bold capitalize transition-all ${view === m ? 'bg-primary shadow-sm text-white' : 'text-muted-foreground hover:text-foreground'
                                }`}
                        >
                            {m === 'week' ? t('calendar.week') : m === 'month' ? t('calendar.month') : t('calendar.year')}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2">
                    <button onClick={handlePrev} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors">
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-bold text-foreground min-w-[120px] text-center capitalize">
                        {view === 'year' ? baseDate.getFullYear() : (mounted ? title : '')}
                    </span>
                    <button onClick={handleNext} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors">
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>

            <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-xs border-collapse">
                    <thead>
                        <tr>
                            <th className="sticky left-0 bg-card z-10 p-3 text-left font-bold text-foreground border-b border-r border-border min-w-[140px] shadow-[4px_0_8px_rgba(0,0,0,0.02)]">
                                {t('calendar.player')}
                            </th>
                            {dates.map((d, i) => {
                                const showLabel = !isYear || d.getDate() === 1 || d.getDate() === 15
                                return (
                                    <th key={i} className={`p-1 text-center font-medium text-muted-foreground border-b border-border ${isYear ? 'min-w-[10px] text-[8px]' : 'min-w-[32px] bg-muted/20'}`}>
                                        {showLabel && mounted ? (
                                            isYear && d.getDate() === 1
                                                ? d.toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { month: 'narrow' }).toUpperCase()
                                                : d.getDate()
                                        ) : showLabel ? d.getDate() : ''}
                                    </th>
                                )
                            })}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr key={row.player.id} className="hover:bg-muted/30 transition-colors">
                                <td className="sticky left-0 bg-card z-10 p-2 border-b border-r border-border shadow-[4px_0_8px_rgba(0,0,0,0.02)] font-semibold text-foreground whitespace-nowrap text-xs">
                                    {row.player.name}
                                </td>
                                {dates.map((d, i) => {
                                    const cell = getCellData(row.injuries, d)

                                    // Visual continuity logic
                                    let roundedClass = 'rounded-none'
                                    if (cell) {
                                        const prev = i > 0 ? getCellData(row.injuries, dates[i - 1]) : null
                                        const next = i < dates.length - 1 ? getCellData(row.injuries, dates[i + 1]) : null

                                        const isStart = !prev || prev.phase !== cell.phase
                                        const isEnd = !next || next.phase !== cell.phase

                                        if (isYear) {
                                            if (isStart && isEnd) roundedClass = 'rounded-sm mx-[1px]'
                                            else if (isStart) roundedClass = 'rounded-l-sm ml-[1px]'
                                            else if (isEnd) roundedClass = 'rounded-r-sm mr-[1px]'
                                        } else {
                                            if (isStart && isEnd) roundedClass = 'rounded-lg mx-1'
                                            else if (isStart) roundedClass = 'rounded-l-lg ml-1'
                                            else if (isEnd) roundedClass = 'rounded-r-lg mr-1'
                                        }
                                    }

                                    return (
                                        <td key={i} className={cellClass}>
                                            {cell ? (
                                                <div
                                                    className={`${contentClass} ${cell.color} ${roundedClass} transition-colors`}
                                                    title={mounted ? `${row.player.name} - ${cell.phase} (${d.toLocaleDateString()})` : ''}
                                                >
                                                    {!isYear && cell.sessionCount > 0 ? cell.sessionCount : ''}
                                                </div>
                                            ) : null}
                                        </td>
                                    )
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {!isYear && (
                <div className="p-3 bg-muted/30 flex flex-wrap gap-4 text-[10px] text-muted-foreground justify-end border-t border-border">
                    <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-red-500/50"></div> {t('calendar.rehab_legend')}</div>
                    <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-yellow-500/50"></div> {t('calendar.on_field_legend')}</div>
                    <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-emerald-500/50"></div> {t('calendar.training_legend')}</div>
                    <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-primary/50"></div> {t('calendar.competition_legend')}</div>
                </div>
            )}
        </div>
    )
}
