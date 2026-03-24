import React, { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { Printer, X, Calendar, Activity, TrendingUp, MapPin, Dumbbell, Stethoscope, Award, User, FileText, Shield, MoveUp } from 'lucide-react'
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


const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']

export default function InjuryReport({ injury, treatments, sessions, externalLoad, assessments, dailyRecovery, onClose }: InjuryReportProps) {
    const { phases, getTranslatedName, getPhaseColor } = useMethodology()
    const { t, language } = useI18n()
    const [isDetailed, setIsDetailed] = useState(false)
    const [mounted, setMounted] = useState(false)
    const { organization, loading: orgLoading } = useCurrentOrganization()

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

        // Phase breakdown (Iterate through ALL methodology phases to ensure colors and order)
        const phaseItems = [...phases].sort((a, b) => a.sort_order - b.sort_order).map(p => {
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

        // Gym volume (Sum readaptation and prevention sessions if available)
        const gymVolume = sessions.reduce((total, s) => {
            // Check if it has volume, regardless of explicit type, but favoring readaptation/prevention concepts
            return total + (Number(s.gym_volume) || Number(s.volume_load) || 0)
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

        // GPS Last Week (Priority to externalLoad)
        const oneWeekAgo = new Date()
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)
        // Set to midnight to ensure inclusive comparison
        oneWeekAgo.setHours(0, 0, 0, 0)

        const lastWeekGPSItems = allGPSItems.filter(s => new Date(s.session_date || s.date) >= oneWeekAgo)

        const lastWeekGPS = {
            totalDistance: lastWeekGPSItems.reduce((sum, s) => sum + (Number(s.total_distance) || 0), 0),
            totalSAI: lastWeekGPSItems.reduce((sum, s) => sum + (Number(s.hsr_total || s.high_speed_running) || 0), 0),
            maxSpeed: lastWeekGPSItems.length > 0 ? Math.max(...lastWeekGPSItems.map(s => Number(s.max_speed) || 0)) : 0,
            count: lastWeekGPSItems.length
        }

        // --- ACWR (EWMA) Calculation ---
        // Combine all load sources (Sessions RPE + External Load) and sort by date
        const allLoadPoints = [
            ...sessions.map(s => ({
                date: s.session_date,
                load: (Number(s.rpe) || 0) * (Number(s.duration_minutes) || 0)
            })),
            ...externalLoad.map(e => ({
                date: e.date,
                load: Number(e.player_load) || (Number(e.total_distance) / 10) || 0 // Fallback estimate
            }))
        ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        // We need a continuous daily timeline for EWMA
        const ewmaTimeline: Record<string, number> = {};
        if (allLoadPoints.length > 0) {
            allLoadPoints.forEach(p => {
                const d = format(new Date(p.date), 'yyyy-MM-dd');
                ewmaTimeline[d] = (ewmaTimeline[d] || 0) + p.load;
            });
        }

        // Function to calculate EWMA for a given date
        let currentAcute = 0; // 7 days -> lambda = 2/8 = 0.25
        let currentChronic = 0; // 28 days -> lambda = 2/29 ~ 0.069
        const lambdaAcute = 2 / (7 + 1);
        const lambdaChronic = 2 / (28 + 1);
        let acwrValue = 1.0;

        if (allLoadPoints.length > 0) {
            const startDate = new Date(allLoadPoints[0].date);
            const endDate = new Date(); // Calculate up to today

            // Loop through every day from start to end
            for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
                const dateStr = format(d, 'yyyy-MM-dd');
                const dayLoad = ewmaTimeline[dateStr] || 0;

                // EWMA Formula: Today = Load * lambda + Yesterday * (1 - lambda)
                // Initialize with the first day's load if 0
                if (currentAcute === 0 && dayLoad > 0) {
                    currentAcute = dayLoad;
                    currentChronic = dayLoad;
                } else {
                    currentAcute = dayLoad * lambdaAcute + currentAcute * (1 - lambdaAcute);
                    currentChronic = dayLoad * lambdaChronic + currentChronic * (1 - lambdaChronic);
                }
            }
            acwrValue = currentChronic > 0 ? currentAcute / currentChronic : 0; // Avoid NaN
        }

        // --- End ACWR ---


        // Progress percentage for visual bar
        const criteria = injury.recovery_criteria || { medical: [], sport: [], competitive: [] }
        const allCriteria = [
            ...(Array.isArray(criteria.medical) ? criteria.medical : []),
            ...(Array.isArray(criteria.sport) ? criteria.sport : []),
            ...(Array.isArray(criteria.competitive) ? criteria.competitive : [])
        ]
        const completedCriteria = allCriteria.filter((c: any) => c.checked).length
        const progressPercent = allCriteria.length > 0 ? Math.round((completedCriteria / allCriteria.length) * 100) : 0

        // --- Daily Evolution (New Logic) ---
        // 1. Until first session with progress > 0, show 0.
        // 2. Fill forward logic from sessions.

        // Prepare sessions data map: date -> progress%
        // We assume sessions might have a snapshot of progress, OR we use the fact that a session happened.
        // Since we don't have explicit historical progress snapshots in `sessions` yet (unless saved in dailyRecovery),
        // we will try to use `dailyRecovery` if available, or fallback to a simulated logic if needed.
        // *Assuming dailyRecovery prop will optionally be passed or found in injury object*

        // Daily Evolution (Step-wise reconstruction logic)
        const daysToShow = Math.max(14, totalDays)

        // Find the date of the first session
        const firstSessionTimestamp = sessions.length > 0
            ? Math.min(...sessions.map(s => new Date(s.session_date).getTime()))
            : null;
        const firstSessionDate = firstSessionTimestamp ? new Date(firstSessionTimestamp) : null;
        if (firstSessionDate) firstSessionDate.setHours(0, 0, 0, 0);

        const dailyEvolution = Array.from({ length: daysToShow }, (_, i) => {
            const currentDayDate = new Date(injuryDate || new Date())
            currentDayDate.setDate(currentDayDate.getDate() + i)
            // Set end of day to include all updates from that day
            currentDayDate.setHours(23, 59, 59, 999)

            const dateStr = format(currentDayDate, 'yyyy-MM-dd')

            // Check if before first session
            if (firstSessionDate && currentDayDate < firstSessionDate) {
                return { day: i, progress: 0 }
            }

            // 1. Try explicit snapshot (if available)
            const snapshot = (dailyRecovery || injury.daily_recovery || []).find((d: any) =>
                format(new Date(d.recovery_date || d.date), 'yyyy-MM-dd') === dateStr
            )
            if (snapshot) return { day: i, progress: snapshot.recovery_percentage }

            // 2. Reconstruct from criteria timestamps
            const completedCount = allCriteria.filter(c => {
                if (!c.checked) return false
                if (c.updated_at) {
                    return new Date(c.updated_at) <= currentDayDate
                }
                // Fallback: untimestamped checks are counted if we are past the first session
                // This satisfies "yesterday back to first session should be 29%" (assuming 29% is the untimestamped backlog)
                return true
            }).length

            const progressAtDay = allCriteria.length > 0 ? Math.round((completedCount / allCriteria.length) * 100) : 0
            return { day: i, progress: progressAtDay }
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
            totalTreatments: treatments.length,
            phaseItems,
            topZones,
            gymVolume,
            gpsAverages,
            lastWeekGPS,
            acuteChronicRatio: acwrValue, // Use the new EWMA value
            progressPercent,
            dailyEvolution,
            currentPhase: currentPhaseObj ? getTranslatedName(currentPhaseObj) : 'available',
            gkMetrics: {
                isGoalkeeper: injury.player?.position?.toLowerCase().includes('portero') || injury.player?.position?.toLowerCase().includes('goalkeeper'),
                totalDives: allGPSItems.reduce((sum, s) => sum + (Number(s.dive_count) || 0), 0),
                totalDiveLoad: allGPSItems.reduce((sum, s) => sum + (Number(s.dive_load_left || 0) + Number(s.dive_load_right || 0) + Number(s.dive_load_center || 0)), 0),
                totalJumps: allGPSItems.reduce((sum, s) => sum + (Number(s.total_jumps) || 0), 0),
                highImpacts: allGPSItems.reduce((sum, s) => sum + (Number(s.impact_dive_load_left_high || 0) + Number(s.impact_dive_load_right_high || 0)), 0),
            }
        }
    }, [injury, treatments, sessions, externalLoad, phases, language, t, getTranslatedName, dailyRecovery])

    const handlePrint = () => {
        // Small delay for React to finalize the chart and UI state
        setTimeout(() => {
            window.print()
        }, 500)
    }

    const getInjuryTypeColor = (type: string) => {
        return INJURY_TYPE_COLORS[type] || '#64748B'
    }

    const getCurrentPhaseName = (phase: string) => {
        if (!phase || phase === 'available') return (t('players.available' as any) || 'Disponible').toUpperCase()

        // Find if this phase is one of the custom ones
        const found = phases.find(p => p.name_es === phase || p.name_en === phase || getTranslatedName(p) === phase)
        if (found) return getTranslatedName(found).toUpperCase()

        return (phase || 'Proceso Readaptación').toUpperCase()
    }

    // Helper to get phase for a specific date
    const getPhaseForDate = (dateStr: string) => {
        const d = new Date(dateStr)
        const time = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

        // Check competitive discharge
        if (injury.competitive_discharge_date) {
            const cDate = new Date(injury.competitive_discharge_date)
            const comp = new Date(cDate.getFullYear(), cDate.getMonth(), cDate.getDate()).getTime()
            if (time >= comp) return { name: t('players.available'), color: '#10B981' };
        }

        let sortOrder = 1; // Default
        if (injury.medical_discharge_date) {
            const mDate = new Date(injury.medical_discharge_date)
            const med = new Date(mDate.getFullYear(), mDate.getMonth(), mDate.getDate()).getTime()
            if (time >= med) sortOrder = 2;
        }
        if (injury.sport_discharge_date) {
            const sDate = new Date(injury.sport_discharge_date)
            const sport = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate()).getTime()
            if (time >= sport) sortOrder = 3;
        }

        // Latest session ON OR BEFORE this date
        const relevantSessions = [...sessions]
            .filter(s => {
                const sd = new Date(s.session_date)
                const stime = new Date(sd.getFullYear(), sd.getMonth(), sd.getDate()).getTime()
                return stime <= time
            })
            .sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime());

        if (relevantSessions.length > 0) {
            const lastSession = relevantSessions[0];
            const sPhaseName = lastSession.phase || lastSession.readaptation_phase;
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

        if (phases.length === 0) return { name: '...', color: '#3B82F6' };

        const phaseObj = phases.find(p => p.sort_order === sortOrder) || phases[0];
        if (!phaseObj) return { name: '...', color: '#3B82F6' };

        const name = getTranslatedName(phaseObj);
        return { name, color: phaseObj.color || getPhaseColor(name) };
    };

    if (!mounted) return null

    return createPortal(
        <div className="report-portal-root fixed inset-0 z-[9999] bg-white/95 backdrop-blur-sm overflow-y-auto flex justify-center">
            <style jsx global>{`
                @media print {
                    @page { 
                        size: A4 portrait; 
                        margin: 12mm 10mm 12mm 10mm;
                    }
                    
                    /* Force color printing */
                    * {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    
                    /* Hide non-print elements */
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
                    .page-break { page-break-before: always; }
                    .avoid-break { page-break-inside: avoid; }
                    
                    /* Chart rendering fixes */
                    svg {
                        display: block !important;
                        visibility: visible !important;
                        opacity: 1 !important;
                    }
                    
                    .recharts-wrapper,
                    .recharts-responsive-container {
                        max-width: 100% !important;
                        min-height: 120px !important;
                        position: relative !important;
                        visibility: visible !important;
                        display: block !important;
                    }
                    
                    /* Force SVG paths visibility */
                    .recharts-pie-sector,
                    .recharts-sector,
                    .recharts-pie,
                    path[class*="recharts"] {
                        display: block !important;
                        visibility: visible !important;
                        opacity: 1 !important;
                    }
                    
                    [class*="recharts"] {
                        visibility: visible !important;
                    }

                    .report-container {
                        height: auto !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        box-shadow: none !important;
                        overflow: visible !important;
                    }

                    /* Fix for blank second page and unwanted breaks */
                    html, body {
                        height: auto !important;
                        overflow: visible !important;
                        margin: 0 !important;
                        padding: 0 !important;
                    }

                    section, .card, .avoid-break {
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                        margin-bottom: 10px !important;
                    }
                }
            `}</style>

            <div className="report-container w-full max-w-5xl min-h-screen bg-white shadow-2xl print:shadow-none print:w-full print:max-w-none print:h-auto animate-fade-in-up">

                {/* Controls - No Print */}
                <div className="no-print p-4 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white/90 backdrop-blur z-10">
                    <div className="flex gap-2">
                        <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary transition-colors font-medium">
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

                {/* Report Content - A4 Optimized */}
                <div className="p-8 print:p-0">

                    {/* Header */}
                    {/* Encabezado Premium - Reporte Individual */}
                    <div className="flex justify-between items-center mb-6 border-b-2 border-primary/20 pb-6 print:mb-4 print:pb-4">
                        {/* Logo Software (Izquierda) */}
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 relative">
                                <img src="/logo.png" alt="MedSoccer Pro" className="w-full h-full object-contain" />
                            </div>
                            <div>
                                <h1 className="text-xl font-black uppercase tracking-tighter leading-none">MEDSOCCER PRO</h1>
                                <p className="text-[8px] font-bold text-primary uppercase tracking-[0.2em] mt-1">Smart Injury Management</p>
                            </div>
                        </div>

                        {/* Logo Organización (Derecha) - Solo para impresión o vista reporte */}
                        <div className="flex items-center gap-3 text-right">
                            <div>
                                <h2 className="text-sm font-black text-slate-900 uppercase leading-none">{organization?.name || 'Club'}</h2>
                                <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Departamento Médico</p>
                            </div>
                            {organization?.logo_url ? (
                                <img src={organization.logo_url} alt={organization.name} className="h-12 w-12 object-contain" />
                            ) : (
                                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center border-2 border-border/10">
                                    <FileText className="w-6 h-6 text-muted-foreground/30" />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Hero Card - Player & Injury Info */}
                    <div className="bg-white rounded-xl border-2 border-slate-200 overflow-hidden mb-6 avoid-break print:mb-4">
                        <div className="p-5 flex items-center justify-between print:p-4">
                            {/* Left: Photo + Info */}
                            <div className="flex items-center gap-5">
                                <div className="relative">
                                    <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-white shadow-lg print:w-20 print:h-20 transition-transform hover:scale-105 duration-300">
                                        {injury.player?.photo_url ? (
                                            <img src={injury.player.photo_url} alt={injury.player.name} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-400">
                                                <User className="w-14 h-14" />
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div>
                                    <h1 className="text-4xl font-black text-slate-900 leading-none mb-2 print:text-2xl tracking-tighter">{injury.player?.name || 'Jugador'}</h1>
                                    <p className="text-xl font-bold text-slate-700 mb-3 print:text-base">{injury.diagnosis || 'Sin diagnóstico'}</p>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="px-3 py-1 rounded-full text-xs font-bold text-white uppercase tracking-wide print:px-2 print:py-0.5 print:text-[10px]"
                                            style={{ backgroundColor: getInjuryTypeColor(injury.injury_type) }}
                                        >
                                            {injury.injury_type || 'Sin especificar'}
                                        </span>
                                        <span className="text-xs text-slate-500 font-medium">
                                            {injury.injury_date && format(new Date(injury.injury_date), "d MMM yyyy", { locale: es })}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Right: Days Out + Progress */}
                            <div className="flex flex-col items-center">
                                <div className="w-20 h-20 rounded-full border-4 border-primary flex flex-col items-center justify-center mb-2 print:w-16 print:h-16">
                                    <span className="text-3xl font-black text-slate-900 leading-none print:text-2xl">{stats.totalDays}</span>
                                </div>
                                <span className="text-xs text-slate-500 font-bold uppercase tracking-wide mb-3 print:text-[10px]">días de baja</span>
                                <div className="w-full max-w-[200px]">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-[9px] text-slate-500 font-medium">Progreso</span>
                                        <span className="text-[9px] text-primary font-bold">{stats.progressPercent}%</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-primary/50 to-primary rounded-full transition-all"
                                            style={{ width: `${stats.progressPercent}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Bottom Stripe - Current Phase */}
                        <div
                            className="px-5 py-2 flex items-center justify-center gap-2 print:py-1.5"
                            style={{
                                backgroundColor: stats.currentPhase === 'available' ? '#10B981' : getPhaseColor(stats.currentPhase),
                                color: 'white'
                            }}
                        >
                            {stats.currentPhase === 'available' ? <Award className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
                            <span className="text-sm font-bold uppercase tracking-wide print:text-xs">
                                {getCurrentPhaseName(stats.currentPhase)}
                            </span>
                        </div>
                    </div>
                    {/* Information Cards Row */}
                    <div className="grid grid-cols-3 gap-4 mb-6 avoid-break print:gap-3 print:mb-4">
                        {/* Card 1: Mecanismo & Pronóstico */}
                        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 print:p-3">
                            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <Activity size={14} className="text-primary/50" />
                                Mecanismo & Pronóstico
                            </h3>
                            <div className="space-y-2">
                                <div>
                                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">Mecanismo</p>
                                    <p className="text-xs font-bold text-slate-700">{injury.mechanism || 'Sin descripción'}</p>
                                </div>
                                <div>
                                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">Actividad</p>
                                    <p className="text-xs font-bold text-slate-700">{injury.activity_type || 'Entrenamiento'}</p>
                                </div>
                                <div>
                                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">Pronóstico Inicial</p>
                                    <p className="text-xs font-bold text-slate-700">{injury.prognosis || '1-3 semanas'}</p>
                                </div>
                            </div>
                        </div>

                        {/* Card 2: Prueba Diagnóstica */}
                        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 print:p-3">
                            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <FileText size={14} className="text-primary/50" />
                                Prueba Diagnóstica
                            </h3>
                            <div className="aspect-video bg-slate-200 rounded-lg overflow-hidden relative border border-slate-300">
                                {injury.diagnostic_files && injury.diagnostic_files.length > 0 ? (
                                    <img
                                        src={injury.diagnostic_files[0].url}
                                        alt="Diagnostic"
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                            e.currentTarget.parentElement!.innerHTML = '<div class="w-full h-full flex flex-col items-center justify-center"><p class="text-[8px] font-bold text-slate-400 uppercase">Ver Adjuntos</p></div>'
                                        }}
                                    />
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 italic">
                                        <p className="text-[10px]">Sin imagen adjunta</p>
                                    </div>
                                )}
                            </div>
                            <p className="text-[9px] text-slate-400 font-bold uppercase mt-2 text-center">
                                {injury.diagnostic_files?.[0]?.name || 'Prueba por el cuerpo médico'}
                            </p>
                        </div>

                        {/* Card 3: Timeline Altas */}
                        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 print:p-3">
                            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <Calendar size={14} className="text-primary/50" />
                                Timeline Altas
                            </h3>
                            <div className="space-y-3 pt-1">
                                {injury.medical_discharge_date && (
                                    <div className="flex items-center gap-2">
                                        <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                                            <TrendingUp size={10} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-700 leading-none">Alta Médica</p>
                                            <p className="text-[9px] text-slate-500">{format(new Date(injury.medical_discharge_date), "d MMM yyyy", { locale: es })}</p>
                                        </div>
                                    </div>
                                )}
                                {injury.sport_discharge_date && (
                                    <div className="flex items-center gap-2">
                                        <div className="w-4 h-4 rounded-full bg-primary/50 text-white flex items-center justify-center">
                                            <TrendingUp size={10} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-700 leading-none">Alta Deportiva</p>
                                            <p className="text-[9px] text-slate-500">{format(new Date(injury.sport_discharge_date), "d MMM yyyy", { locale: es })}</p>
                                        </div>
                                    </div>
                                )}
                                {injury.competitive_discharge_date && (
                                    <div className="flex items-center gap-2">
                                        <div className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                            <Award size={10} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-700 leading-none">Alta Competitiva</p>
                                            <p className="text-[9px] text-slate-500">{format(new Date(injury.competitive_discharge_date), "d MMM yyyy", { locale: es })}</p>
                                        </div>
                                    </div>
                                )}
                                {!injury.medical_discharge_date && !injury.sport_discharge_date && !injury.competitive_discharge_date && (
                                    <div className="text-center py-4 bg-white/50 rounded border border-slate-100 italic">
                                        <p className="text-[10px] text-slate-400">Sin altas registradas</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Phase Progress Bar */}
                    <div className="mb-6 avoid-break print:mb-4">
                        <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                            <Activity size={14} className="text-primary/50" />
                            Sesiones x Fase
                        </h3>
                        <div className="flex h-10 w-full rounded-2xl overflow-hidden shadow-sm border border-slate-100 print:h-8">
                            {stats.phaseItems.map((phase, i, arr) => {
                                // Calculate relative width based on count, but give at least some width if they want to see all phases?
                                // User said: "5 sesiones... 4 sesiones... 9... 5... el grafico deberia ser una barra..."
                                // This implies segments should be proportional to session counts.
                                // If 0 sessions, maybe skip or show tiny? Usually skipped or fixed width.
                                // The user wants to see the counts inside.
                                const total = stats.totalSessions || 1;
                                const width = stats.totalSessions > 0 ? (phase.count / total) * 100 : 100 / arr.length;

                                if (stats.totalSessions > 0 && phase.count === 0) return null;

                                return (
                                    <div
                                        key={phase.name}
                                        className="h-full flex items-center justify-center text-white font-black text-sm print:text-xs"
                                        style={{
                                            width: `${width}%`,
                                            backgroundColor: phase.color,
                                            borderRight: i < arr.length - 1 ? '2px solid white' : 'none'
                                        }}
                                    >
                                        {phase.count > 0 ? phase.count : ''}
                                    </div>
                                )
                            })}
                            {stats.totalSessions === 0 && (
                                <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-400 italic text-xs">
                                    0 sesiones registradas
                                </div>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 print:mt-2">
                            {stats.phaseItems.map(p => (
                                <div key={p.name} className="flex items-center gap-1.5">
                                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                                    <span className="text-[9px] font-bold text-slate-500 uppercase whitespace-nowrap">{p.name}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-3 gap-6 mb-8 avoid-break print:gap-4 print:mb-6">
                        {/* KPI 1: Tratamientos */}
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5 print:p-4">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tratamientos</h3>
                                <Stethoscope className="text-primary/50" size={16} />
                            </div>
                            <div className="text-4xl font-black text-slate-900 leading-none mb-1 print:text-3xl">
                                {stats.totalTreatments}
                            </div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Recibidos en total</p>
                        </div>

                        {/* KPI 2: Zonas Tratadas (PieChart) */}
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5 print:p-4 h-48">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Zonas Tratadas</h3>
                                <MapPin className="text-emerald-500" size={16} />
                            </div>
                            <div className="h-32 w-full mt-2">
                                {stats.topZones.length > 0 ? (
                                    <div className="flex items-center justify-center h-full w-full">
                                        <PieChart width={160} height={120}>
                                            <Pie
                                                data={stats.topZones}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius="40%"
                                                outerRadius="80%"
                                                paddingAngle={4}
                                                dataKey="value"
                                                label={({ name, percent }) => `${name.substring(0, 5)} ${(percent * 100).toFixed(0)}%`}
                                                labelLine={false}
                                                style={{ fontSize: '8px', fontWeight: 'bold' }}
                                                stroke="none"
                                                isAnimationActive={false}
                                            >
                                                {stats.topZones.map((_, index) => (
                                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                ))}
                                            </Pie>
                                        </PieChart>
                                    </div>
                                ) : (
                                    <div className="flex items-center justify-center h-full text-slate-400 italic text-[10px]">Sin datos</div>
                                )}
                            </div>
                        </div>

                        {/* KPI 3: Volumen Gym */}
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5 print:p-4 h-48">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Carga Gimnasio</h3>
                                <Dumbbell className="text-amber-500" size={16} />
                            </div>
                            <div className="text-4xl font-black text-slate-900 leading-none mb-1 print:text-3xl">
                                {(stats.gymVolume / 1000).toFixed(1)}k
                            </div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Kg movidos totales</p>
                            <div className="mt-4 flex items-center gap-2">
                                <div className="h-2 flex-1 bg-slate-100 rounded-full overflow-hidden">
                                    <div className="h-full bg-amber-500 w-[65%]" />
                                </div>
                                <span className="text-[9px] font-bold text-amber-600">65% Vol. habitual</span>
                            </div>
                        </div>

                        {/* Row 2: GPS Promedios */}
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5 print:p-4">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center justify-between">
                                GPS Última Semana
                                <Activity size={12} className="text-primary/50" />
                            </h3>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <p className="text-[8px] font-bold text-slate-400 uppercase mb-0.5 whitespace-nowrap">Dist. Total</p>
                                    <p className="text-sm font-black text-slate-800">{(stats.lastWeekGPS.totalDistance / 1000).toFixed(1)} km</p>
                                </div>
                                <div>
                                    <p className="text-[8px] font-bold text-slate-400 uppercase mb-0.5 whitespace-nowrap">SAI (HSR)</p>
                                    <p className="text-sm font-black text-slate-800">{stats.lastWeekGPS.totalSAI.toFixed(1)} m</p>
                                </div>
                                <div>
                                    <p className="text-[8px] font-bold text-slate-400 uppercase mb-0.5 whitespace-nowrap">Vel. Máx</p>
                                    <p className="text-sm font-black text-slate-800">{stats.gpsAverages.maxSpeed.toFixed(1)} km/h</p>
                                </div>
                                <div>
                                    <p className="text-[8px] font-bold text-slate-400 uppercase mb-0.5 whitespace-nowrap">Hist. Prom</p>
                                    <p className="text-sm font-black text-slate-400">{(stats.gpsAverages.distance / 1000).toFixed(1)} km</p>
                                </div>
                            </div>
                        </div>

                        {/* KPI Extra: Goalkeeper Metrics */}
                        {stats.gkMetrics.isGoalkeeper && (
                            <div className="bg-slate-900 rounded-xl border-2 border-slate-800 p-5 print:p-4 text-white">
                                <h3 className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest mb-4 flex items-center justify-between">
                                    Métricas Portero (Total)
                                    <Shield size={12} className="text-emerald-400" />
                                </h3>
                                <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                                    <div>
                                        <p className="text-[8px] font-bold text-slate-500 uppercase mb-0.5">Dives Totales</p>
                                        <p className="text-xl font-black text-white">{stats.gkMetrics.totalDives}</p>
                                    </div>
                                    <div>
                                        <p className="text-[8px] font-bold text-slate-500 uppercase mb-0.5">Dive Load</p>
                                        <p className="text-xl font-black text-blue-400">{Math.round(stats.gkMetrics.totalDiveLoad)}</p>
                                    </div>
                                    <div>
                                        <p className="text-[8px] font-bold text-slate-500 uppercase mb-0.5">Saltos Totales</p>
                                        <p className="text-xl font-black text-white flex items-center gap-1">
                                            {stats.gkMetrics.totalJumps}
                                            <MoveUp size={10} className="text-emerald-400" />
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[8px] font-bold text-slate-500 uppercase mb-0.5">Impactos HI</p>
                                        <p className="text-xl font-black text-red-400">{stats.gkMetrics.highImpacts}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* KPI 5: ACWR (EWMA) */}
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5 print:p-4 text-center flex flex-col items-center justify-center">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">ACWR (EWMA)</h3>
                            <div className="relative w-24 h-12 overflow-hidden mb-2">
                                <div className="absolute top-0 left-0 w-24 h-24 rounded-full border-8 border-slate-100" />
                                <div
                                    className={`absolute top-0 left-0 w-24 h-24 rounded-full border-8 ${stats.acuteChronicRatio > 1.3 ? 'border-red-500' : stats.acuteChronicRatio < 0.8 ? 'border-amber-500' : 'border-emerald-500'}`}
                                    style={{ clipPath: 'inset(0 50% 0 0)', transform: `rotate(${Math.min(180, stats.acuteChronicRatio * 100)}deg)` }}
                                />
                            </div>
                            <div className="text-3xl font-black text-slate-900 leading-none print:text-2xl">
                                {stats.acuteChronicRatio.toFixed(2)}
                            </div>
                            <p
                                className="text-[9px] font-bold uppercase tracking-widest mt-1"
                                style={{ color: stats.acuteChronicRatio > 1.3 ? '#EF4444' : stats.acuteChronicRatio < 0.8 ? '#F59E0B' : '#10B981' }}
                            >
                                {stats.acuteChronicRatio > 1.3 ? 'Riesgo Alto' : stats.acuteChronicRatio < 0.8 ? 'Riesgo Bajo' : 'Zona Óptima'}
                            </p>
                        </div>

                        {/* KPI 6: Timeline Días */}
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5 print:p-4">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Evolución Recuperación</h3>
                            <div className="h-20 w-full flex items-end gap-[1px] pb-2">
                                {stats.dailyEvolution.map((item, i) => (
                                    <div
                                        key={i}
                                        className="flex-1 rounded-t bg-blue-100/50 relative group min-w-[1px]"
                                        style={{ height: `${item.progress}%` }}
                                    >
                                        <div className={`absolute inset-0 bg-primary/50 transition-opacity rounded-t ${i === stats.dailyEvolution.length - 1 ? 'opacity-100' : 'opacity-40 hover:opacity-100'}`} />
                                        {stats.dailyEvolution.length < 31 && item.progress > 0 && (i === 0 || stats.dailyEvolution[i].progress !== stats.dailyEvolution[i - 1].progress) && (
                                            <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[8px] font-bold text-primary opacity-0 group-hover:opacity-100">{item.progress}%</span>
                                        )}
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-between text-[8px] font-bold text-slate-400 uppercase">
                                <span>Lesión</span>
                                <span>Hoy</span>
                            </div>
                        </div>
                    </div>

                    {/* Footer - Only Print */}
                    <div className="hidden print:flex justify-between items-end mt-12 pt-10 border-t border-slate-100">
                        <div className="text-[9px] text-slate-400 max-w-[250px]">
                            Documento informativo generado para el seguimiento de la lesión deportiva. Confidencial y de uso exclusivo interno.
                        </div>
                        <div className="text-[10px] font-bold text-slate-900">
                            Resumen Ejecutivo Lesional • Hoja 1
                        </div>
                    </div>

                    {/* Detailed Report Pages */}
                    {isDetailed && (
                        <>
                            <div className="page-break" />
                            <div className="pt-10">
                                <div className="flex justify-between items-center mb-8">
                                    <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Anexo: Listado de Tratamientos</h2>
                                    <span className="bg-primary/5 text-primary px-4 py-1.5 rounded-full font-black text-xs uppercase tracking-widest">{treatments.length} registros</span>
                                </div>
                                <table className="w-full text-left text-sm border-collapse rounded-xl overflow-hidden shadow-sm border border-slate-200">
                                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-black tracking-widest border-b border-slate-200">
                                        <tr>
                                            <th className="py-4 px-6">Día</th>
                                            <th className="py-4 px-6">Fecha</th>
                                            <th className="py-4 px-6">Técnica</th>
                                            <th className="py-4 px-6">Zona</th>
                                            <th className="py-4 px-6">Fase</th>
                                            <th className="py-4 px-6">Observaciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {treatments.map((t, i) => (
                                            <tr key={i} className="hover:bg-slate-50 transition-colors">
                                                <td className="py-4 px-6 font-bold text-slate-400">{i + 1}</td>
                                                <td className="py-4 px-6 font-black text-slate-800 whitespace-nowrap">
                                                    {format(new Date(t.treatment_date), "dd MMM, HH:mm", { locale: es })}
                                                </td>
                                                <td className="py-4 px-6 font-bold text-primary">{t.technique}</td>
                                                <td className="py-4 px-6 font-medium text-slate-700">{t.body_zone}</td>
                                                <td className="py-4 px-6">
                                                    {(() => {
                                                        const p = getPhaseForDate(t.treatment_date);
                                                        return (
                                                            <span
                                                                className="px-3 py-1 rounded-full text-[9px] font-black uppercase text-white shadow-sm whitespace-nowrap"
                                                                style={{ backgroundColor: p.color }}
                                                            >
                                                                {p.name}
                                                            </span>
                                                        );
                                                    })()}
                                                </td>
                                                <td className="py-4 px-6 text-slate-400 text-xs italic">{t.notes || '-'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="page-break" />
                            <div className="pt-10">
                                <div className="flex justify-between items-center mb-8">
                                    <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Anexo: Sesiones de Readaptación</h2>
                                    <span className="bg-amber-50 text-amber-700 px-4 py-1.5 rounded-full font-black text-xs uppercase tracking-widest">{sessions.length} registros</span>
                                </div>
                                <table className="w-full text-left text-sm border-collapse rounded-xl overflow-hidden shadow-sm border border-slate-200">
                                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-black tracking-widest border-b border-slate-200">
                                        <tr>
                                            <th className="py-4 px-6">Sesión</th>
                                            <th className="py-4 px-6">Fecha</th>
                                            <th className="py-4 px-6">Fase</th>
                                            <th className="py-4 px-6">Distancia</th>
                                            <th className="py-4 px-6">Vol. Gym</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {sessions.map((s, i) => (
                                            <tr key={i} className="hover:bg-slate-50 transition-colors">
                                                <td className="py-4 px-6 font-bold text-slate-400">{i + 1}</td>
                                                <td className="py-4 px-6 font-black text-slate-800 whitespace-nowrap">
                                                    {format(new Date(s.session_date), "dd MMM, HH:mm", { locale: es })}
                                                </td>
                                                <td className="py-4 px-6">
                                                    {(() => {
                                                        const sPhaseName = s.phase || s.readaptation_phase;
                                                        const sPhase = sPhaseName ? phases.find(p =>
                                                            p.name_es === sPhaseName ||
                                                            p.name_en === sPhaseName ||
                                                            getTranslatedName(p) === sPhaseName
                                                        ) : null;

                                                        const p = sPhase ? { name: getTranslatedName(sPhase), color: sPhase.color || getPhaseColor(getTranslatedName(sPhase)) } : getPhaseForDate(s.session_date);

                                                        return (
                                                            <span
                                                                className="px-3 py-1 rounded-full text-[9px] font-black uppercase text-white shadow-sm whitespace-nowrap"
                                                                style={{ backgroundColor: p.color }}
                                                            >
                                                                {p.name}
                                                            </span>
                                                        );
                                                    })()}
                                                </td>
                                                <td className="py-4 px-6 font-black text-primary">
                                                    {(() => {
                                                        const elMatch = externalLoad.find(el => 
                                                            el.session_id === s.id || 
                                                            (el.date === s.session_date?.split('T')[0] && !el.session_id)
                                                        );
                                                        return (elMatch?.total_distance || s.total_distance || 0).toLocaleString();
                                                    })()} m
                                                </td>
                                                <td className="py-4 px-6 font-black text-amber-600">{s.gym_volume || 0} kg</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="page-break" />
                            <div className="pt-10 pb-10">
                                <div className="flex justify-between items-center mb-8">
                                    <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Anexo: Valoraciones & Tests</h2>
                                    <span className="bg-emerald-50 text-emerald-700 px-4 py-1.5 rounded-full font-black text-xs uppercase tracking-widest">{assessments.length} registros</span>
                                </div>
                                {assessments.length > 0 ? (
                                    <div className="grid grid-cols-2 gap-6">
                                        {assessments.map((a, i) => (
                                            <div key={i} className="bg-white rounded-xl border-2 border-slate-100 p-6 shadow-sm">
                                                <div className="flex justify-between mb-4 border-b border-slate-50 pb-2">
                                                    <h4 className="font-black text-slate-800 uppercase text-xs">{a.title || 'Valoración funcional'}</h4>
                                                    <span className="text-[10px] font-bold text-slate-400">{format(new Date(a.date), "dd/MM/yy")}</span>
                                                </div>
                                                <div className="space-y-4">
                                                    <p className="text-sm text-slate-600 font-bold leading-relaxed">{a.results || a.observations || 'Sin observaciones registradas'}</p>
                                                    {a.score !== undefined && (
                                                        <div className="flex items-center gap-3">
                                                            <div className="h-2 flex-1 bg-slate-100 rounded-full overflow-hidden">
                                                                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(a.score / 10) * 100}%` }} />
                                                            </div>
                                                            <span className="text-sm font-black text-emerald-600">{a.score}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-20 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                                        <FileText className="mx-auto text-slate-200 mb-4" size={48} />
                                        <p className="font-bold text-slate-400 uppercase text-sm tracking-widest">No hay valoraciones registradas en este periodo</p>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                </div>
            </div>
        </div>,
        document.body
    )
}
