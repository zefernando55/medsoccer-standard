import React, { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { Printer, X, Calendar, Activity, TrendingUp, MapPin, Dumbbell, Stethoscope, Award, User, FileText } from 'lucide-react'
import { format, differenceInDays } from 'date-fns'
import { es } from 'date-fns/locale'
import { useMethodology } from '@/hooks/useMethodology'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

interface InjuryReportProps {
    injury: any
    treatments: any[]
    sessions: any[]
    externalLoad: any[]
    assessments: any[]
    dailyRecovery?: any[]
    onClose: () => void
}

const INJURY_TYPE_COLORS: Record<string, string> = {
    'Muscular': '#EF4444',      // Red
    'Ligamentosa': '#F59E0B',   // Amber
    'Tendinosa': '#3B82F6',     // Blue
    'Articular': '#8B5CF6',     // Purple
    'Ósea': '#64748B',          // Slate
}


// Default colors, will be updated with organization primary color if available
const DEFAULT_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']

export default function InjuryReport({ injury, treatments, sessions, externalLoad, assessments, dailyRecovery = [], onClose }: InjuryReportProps) {
    const { phases, getTranslatedName, getPhaseColor } = useMethodology()
    const { t, language } = useI18n()
    const [isDetailed, setIsDetailed] = useState(false)
    const [mounted, setMounted] = useState(false)
    const { organization, loading: orgLoading } = useCurrentOrganization()

    const brandColor = organization?.primary_color || '#0055FF'
    const chartColors = useMemo(() => {
        const colors = [...DEFAULT_COLORS]
        if (organization?.primary_color) {
            colors[0] = organization.primary_color
        }
        return colors
    }, [organization?.primary_color])

    useEffect(() => {
        setMounted(true)
        document.body.classList.add('printing-mode')

        return () => document.body.classList.remove('printing-mode')
    }, [])

    // --- Calculate Statistics ---
    const stats = useMemo(() => {
        // Total days injured
        const injuryDate = injury.injury_date ? new Date(injury.injury_date) : null
        const recoveryDate = injury.competitive_discharge_date
            ? new Date(injury.competitive_discharge_date)
            : new Date()
        const totalDays = injuryDate ? differenceInDays(recoveryDate, injuryDate) : 0

        // Total sessions count
        const totalSessions = sessions.length

        // Deduplicate phases by name to prevent bar overflow
        const uniquePhases = phases.reduce((acc, current) => {
            const name = getTranslatedName(current)
            if (!acc.find(p => getTranslatedName(p) === name)) {
                acc.push(current)
            }
            return acc
        }, [] as typeof phases)

        // Phase breakdown (Iterate through ALL methodology phases to ensure colors and order)
        const phaseItems = uniquePhases.sort((a, b) => a.sort_order - b.sort_order).map(p => {
            const pName = getTranslatedName(p)
            const count = sessions.filter(s => {
                const sPhaseName = s.phase || s.readaptation_phase || (s.session_type === 'prevention' ? 'Prevention' : 'Sin fase');
                return sPhaseName === p.name_es || sPhaseName === p.name_en || sPhaseName === pName;
            }).length;

            return {
                name: pName,
                count,
                color: p.color || '#3B82F6'
            }
        })

        const totalPhaseCount = phaseItems.reduce((acc, item) => acc + item.count, 0)

        // Treatment zones
        const treatmentZones = treatments.reduce((acc, t) => {
            const zone = t.body_zone || 'Sin especificar'
            acc[zone] = (acc[zone] || 0) + 1
            return acc
        }, {} as Record<string, number>)

        const topZones = Object.entries(treatmentZones)
            .sort(([, a], [, b]) => (b as number) - (a as number))
            .slice(0, 5)
            .map(([name, value]) => ({ name, value: value as number }))

        // Gym volume (Only from readaptation sessions associated with the injury)
        const gymVolume = sessions.reduce((total, s) => {
            return total + (Number(s.gym_volume) || 0)
        }, 0)

        // GPS averages (total period - priority to external_load, then sessions)
        const allGPSItems = [
            ...externalLoad.map(g => ({ ...g, session_date: g.date })),
            ...sessions.filter(s => s.total_distance || s.hsr_total || s.high_speed_running)
        ]

        const gpsAverages = {
            distance: allGPSItems.length > 0
                ? Math.round(allGPSItems.reduce((sum, s) => sum + (Number(s.total_distance) || 0), 0) / allGPSItems.length)
                : 0,
            hsr: allGPSItems.length > 0
                ? Math.round(allGPSItems.reduce((sum, s) => sum + (Number(s.hsr_total || s.high_speed_running) || 0), 0) / allGPSItems.length)
                : 0,
            maxSpeed: allGPSItems.length > 0
                ? Math.max(...allGPSItems.map(s => Number(s.max_speed) || 0))
                : 0,
            accelerations: allGPSItems.length > 0
                ? Math.round(allGPSItems.reduce((sum, s) => sum + ((Number(s.accelerations) || 0) + (Number(s.decelerations) || 0)), 0) / allGPSItems.length)
                : 0
        }

        // Date thresholds for stats
        const now = new Date()
        const oneWeekAgo = new Date(now)
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)
        const fourWeeksAgo = new Date(now)
        fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28)
        const lastWeekGPSItems = allGPSItems.filter(s => new Date(s.session_date || s.date) >= oneWeekAgo)

        const lastWeekGPS = {
            totalDistance: lastWeekGPSItems.reduce((sum, s) => sum + (Number(s.total_distance) || 0), 0),
            totalSAI: lastWeekGPSItems.reduce((sum, s) => sum + (Number(s.hsr_total || s.high_speed_running) || 0), 0)
        }

        // Acute/Chronic ratio (actual calculation based on sessions RPE + GPS volume if available)
        const calculateLoad = (periodSessions: any[], periodGPS: any[]) => {
            const internalLoad = periodSessions.reduce((sum, s) => sum + ((Number(s.rpe) || 0) * (Number(s.duration_minutes) || 90)), 0)
            const gpsLoad = periodGPS.reduce((sum, g) => sum + (Number(g.player_load) || (Number(g.total_distance) / 10) || 0), 0)
            return internalLoad + gpsLoad
        }

        const acuteSessions = sessions.filter(s => new Date(s.session_date) >= oneWeekAgo)
        const acuteGPS = externalLoad.filter(g => new Date(g.date) >= oneWeekAgo)
        const acuteLoad = calculateLoad(acuteSessions, acuteGPS)

        const chronicSessions = sessions.filter(s => new Date(s.session_date) >= fourWeeksAgo)
        const chronicGPS = externalLoad.filter(g => new Date(g.date) >= fourWeeksAgo)
        const chronicLoad = calculateLoad(chronicSessions, chronicGPS) / 4

        const acuteChronicRatio = chronicLoad > 0 ? (acuteLoad / chronicLoad) : 1.0

        // Progress percentage
        const criteria = injury.recovery_criteria || { medical: [], sport: [], competitive: [] }
        const allCriteria = [
            ...(Array.isArray(criteria.medical) ? criteria.medical : []),
            ...(Array.isArray(criteria.sport) ? criteria.sport : []),
            ...(Array.isArray(criteria.competitive) ? criteria.competitive : [])
        ]
        const completedCriteria = allCriteria.filter((c: any) => c.checked).length
        const progressPercent = allCriteria.length > 0 ? Math.round((completedCriteria / allCriteria.length) * 100) : 0

        // Daily Evolution 
        // fallback to flat line showing current progress to avoid confusing jumps from legacy data
        const daysToShow = Math.max(14, totalDays)
        const dailyProgressData = dailyRecovery.length > 0 ? dailyRecovery : (injury.daily_recovery || [])
        const sortedDaily = [...dailyProgressData].sort((a, b) => a.recovery_date.localeCompare(b.recovery_date))

        const dailyEvolution = Array.from({ length: daysToShow }, (_, i) => {
            const currentDayDate = new Date(injuryDate || new Date())
            currentDayDate.setDate(currentDayDate.getDate() + i)
            const dateStr = format(currentDayDate, 'yyyy-MM-dd')

            // 1. Try to find explicit record
            const explicitRecord = sortedDaily.find((d: any) => d.recovery_date === dateStr)
            if (explicitRecord) return { day: i, progress: explicitRecord.recovery_percentage }

            // 2. Simple fallback: Show the CURRENT progress percent for all days of the injury
            // This prevents the confusing 0% jump if timestamps aren't precise.
            return { day: i, progress: progressPercent }
        })

        // Current phase logic based on user rules:
        const currentPhaseObj = (() => {
            if (injury.competitive_discharge_date) return null; // Player available

            let sortOrder = 1; // Default: Phase 1
            if (injury.medical_discharge_date) sortOrder = 2;
            if (injury.sport_discharge_date) sortOrder = 3;

            if (sessions.length > 0) {
                const latest = [...sessions].sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime())[0];
                const sPhaseName = latest.phase || latest.readaptation_phase;
                const sPhase = phases.find(p =>
                    p.name_es === sPhaseName ||
                    p.name_en === sPhaseName ||
                    getTranslatedName(p) === sPhaseName
                );

                if (sPhase) {
                    if (sPhase.sort_order >= sortOrder || sPhase.sort_order === 4) {
                        sortOrder = sPhase.sort_order;
                    }
                }
            }

            return phases.find(p => p.sort_order === sortOrder) || phases[0];
        })();

        return {
            totalDays,
            totalSessions,
            totalPhaseCount,
            totalTreatments: treatments.length,
            phaseItems,
            topZones,
            gymVolume,
            gpsAverages,
            lastWeekGPS,
            acuteChronicRatio,
            progressPercent,
            dailyEvolution,
            currentPhase: currentPhaseObj ? getTranslatedName(currentPhaseObj) : 'available'
        }
    }, [injury, treatments, sessions, externalLoad, phases, language, t, getTranslatedName])

    const handlePrint = () => {
        window.print()
    }

    const getInjuryTypeColor = (type: string) => {
        return INJURY_TYPE_COLORS[type] || '#64748B'
    }

    const getCurrentPhaseName = (phase: string) => {
        if (!phase || phase === 'available') return (t('players.available' as any) || 'Disponible').toUpperCase()
        const found = phases.find(p => p.name_es === phase || p.name_en === phase || getTranslatedName(p) === phase)
        if (found) return getTranslatedName(found).toUpperCase()
        return (phase || 'Proceso Readaptación').toUpperCase()
    }

    if (!mounted) return null

    return createPortal(
        <div className="report-portal-root fixed inset-0 z-[9999] bg-white/95 backdrop-blur-sm overflow-y-auto flex justify-center">
            <style jsx global>{`
                @media print {
                    @page { 
                        size: A4 portrait; 
                        margin: 12mm 10mm 12mm 10mm;
                    }
                    * {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    body > *:not(.report-portal-root) {
                        display: none !important;
                    }
                    .report-portal-root {
                        position: relative !important;
                        display: block !important;
                        width: 100% !important;
                        height: auto !important;
                        overflow: visible !important;
                        background: white !important;
                    }
                    .no-print { display: none !important; }
                    .report-container {
                        height: auto !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        box-shadow: none !important;
                        overflow: visible !important;
                    }
                    html, body {
                        height: auto !important;
                        overflow: visible !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: white !important;
                    }
                }
            `}</style>

            <div className="report-container w-full max-w-5xl min-h-screen bg-white shadow-2xl print:shadow-none print:w-full print:max-w-none print:h-auto animate-fade-in-up">
                <div className="no-print p-4 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white/90 backdrop-blur z-10">
                    <div className="flex gap-2">
                        <button
                            onClick={handlePrint}
                            className="flex items-center gap-2 px-4 py-2 text-white rounded-lg transition-colors font-medium shadow-lg hover:brightness-110 active:scale-95"
                            style={{ backgroundColor: brandColor }}
                        >
                            <Printer size={18} />
                            Imprimir
                        </button>
                        <label className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer font-medium">
                            <input
                                type="checkbox"
                                checked={isDetailed}
                                onChange={(e) => setIsDetailed(e.target.checked)}
                                className="rounded"
                            />
                            Informe Completo
                        </label>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-8 print:p-0">
                    {/* Header */}
                    <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-4 print:mb-4 print:pb-3">
                        <div className="flex items-center gap-4">
                            {organization?.logo_url ? (
                                <img src={organization.logo_url} alt={organization.name} className="h-16 w-16 object-contain" />
                            ) : (
                                <div className="h-14 w-14 rounded-lg flex items-center justify-center text-white font-black text-xl" style={{ backgroundColor: brandColor }}>
                                    {organization?.name?.charAt(0).toUpperCase()}
                                </div>
                            )}
                            <div>
                                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">{organization?.name || 'Club'}</h2>
                                <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Departamento Médico</p>
                            </div>
                        </div>
                        <div className="flex flex-col items-end">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest opacity-60">Powered by</span>
                                <img src="/logo.png" alt="MedSoccer Pro" className="h-8 w-auto opacity-80" />
                            </div>
                            <p className="text-slate-300 text-[8px] font-mono">
                                {format(new Date(), "d MMM yyyy • HH:mm", { locale: es })}
                            </p>
                        </div>
                    </div>

                    {/* Basic Info */}
                    <div className="bg-white rounded-xl border-2 border-slate-200 overflow-hidden mb-6">
                        <div className="p-5 flex items-center justify-between">
                            <div className="flex items-center gap-5">
                                <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-white shadow-lg">
                                    {injury.player?.photo_url ? (
                                        <img src={injury.player.photo_url} alt={injury.player.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-400">
                                            <User className="w-14 h-14" />
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <h1 className="text-4xl font-black text-slate-900 leading-none mb-2 tracking-tighter">{injury.player?.name}</h1>
                                    <p className="text-xl font-bold text-slate-700 mb-2">{injury.diagnosis}</p>
                                    <span className="px-3 py-1 rounded-full text-xs font-bold text-white uppercase" style={{ backgroundColor: getInjuryTypeColor(injury.injury_type) }}>
                                        {injury.injury_type}
                                    </span>
                                </div>
                            </div>
                            <div className="flex flex-col items-center">
                                <div className="w-20 h-20 rounded-full border-4 flex flex-col items-center justify-center mb-1" style={{ borderColor: brandColor }}>
                                    <span className="text-3xl font-black text-slate-900">{stats.totalDays}</span>
                                </div>
                                <span className="text-[10px] text-slate-500 font-bold uppercase">días de baja</span>
                            </div>
                        </div>
                        <div className="px-5 py-2 flex items-center justify-center gap-2" style={{ backgroundColor: stats.currentPhase === 'available' ? '#10B981' : getPhaseColor(stats.currentPhase), color: 'white' }}>
                            <Activity className="w-4 h-4" />
                            <span className="text-sm font-bold uppercase tracking-wide">{getCurrentPhaseName(stats.currentPhase)}</span>
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-6 mb-8">
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Tratamientos</h3>
                            <div className="text-4xl font-black text-slate-900 leading-none">{stats.totalTreatments}</div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase mt-1">Sesiones registradas</p>
                        </div>
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Ratio A/C</h3>
                            <div className="text-4xl font-black text-slate-900 leading-none">{stats.acuteChronicRatio.toFixed(2)}</div>
                            <p className="text-[10px] font-bold uppercase mt-1" style={{ color: stats.acuteChronicRatio > 1.3 ? '#EF4444' : '#10B981' }}>
                                {stats.acuteChronicRatio > 1.3 ? 'Riesgo Alto' : 'Zona Óptima'}
                            </p>
                        </div>
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Evolución</h3>
                            <div className="h-16 w-full flex items-end gap-1">
                                {stats.dailyEvolution.map((item, i) => (
                                    <div key={i} className="flex-1 bg-slate-100 rounded-t relative group" style={{ height: `${Math.max(5, item.progress)}%` }}>
                                        <div className="absolute inset-0 bg-primary opacity-60 rounded-t" style={{ backgroundColor: brandColor }} />
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-between text-[8px] font-bold text-slate-400 uppercase mt-1">
                                <span>Inicio</span>
                                <span>{stats.progressPercent}% - Hoy</span>
                            </div>
                        </div>
                    </div>

                    {/* Detailed tables if requested */}
                    {isDetailed && (
                        <div className="mt-10 space-y-10">
                            <h3 className="text-xl font-black uppercase text-slate-900 border-b-2 border-slate-900 pb-2">Desglose Detallado</h3>
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-black">
                                        <th className="p-4 text-left">Fecha</th>
                                        <th className="p-4 text-left">Tipo</th>
                                        <th className="p-4 text-left">Descripción / Técnica</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {treatments.map((t, i) => (
                                        <tr key={i}>
                                            <td className="p-4 font-bold">{format(new Date(t.treatment_date), 'dd/MM/yy')}</td>
                                            <td className="p-4 text-primary font-bold">Tratamiento</td>
                                            <td className="p-4">{t.technique}</td>
                                        </tr>
                                    ))}
                                    {sessions.map((s, i) => (
                                        <tr key={i}>
                                            <td className="p-4 font-bold">{format(new Date(s.session_date), 'dd/MM/yy')}</td>
                                            <td className="p-4 text-amber-600 font-bold">Sesión</td>
                                            <td className="p-4">{s.readaptation_phase || 'Readaptación'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="hidden print:block mt-20 pt-10 border-t border-slate-100 text-[10px] text-slate-400 italic">
                        Informe generado por MedSoccer Pro. Confidencial para uso interno deportivo y médico.
                    </div>
                </div>
            </div>
        </div>,
        document.body
    )
}
