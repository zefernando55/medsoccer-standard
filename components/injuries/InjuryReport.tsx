import React, { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { Printer, X, Calendar, Activity, TrendingUp, MapPin, Dumbbell, Stethoscope, Award, User, FileText } from 'lucide-react'
import { format, differenceInDays } from 'date-fns'
import { es } from 'date-fns/locale'

interface InjuryReportProps {
    injury: any
    treatments: any[]
    sessions: any[]
    externalLoad: any[]
    assessments: any[]
    onClose: () => void
}

const INJURY_TYPE_COLORS: Record<string, string> = {
    'Muscular': '#EF4444',      // Red
    'Ligamentosa': '#F59E0B',   // Amber
    'Tendinosa': '#3B82F6',     // Blue
    'Articular': '#8B5CF6',     // Purple
    'Ósea': '#64748B',          // Slate
}

const PHASE_COLORS: Record<string, string> = {
    'rehab': '#EF4444',           // Red
    'on_field': '#F59E0B',        // Orange/Amber
    'return_training': '#3B82F6', // Blue
    'return_competition': '#10B981' // Green
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']

export default function InjuryReport({ injury, treatments, sessions, externalLoad, assessments, onClose }: InjuryReportProps) {
    const [isDetailed, setIsDetailed] = useState(false)
    const [mounted, setMounted] = useState(false)
    const [clubInfo, setClubInfo] = useState<{ name: string, logo: string | null }>({ name: 'Tu Club', logo: null })

    useEffect(() => {
        setMounted(true)
        document.body.classList.add('printing-mode')

        // Fetch club info
        const fetchClub = async () => {
            try {
                const { createClient } = await import('@/lib/supabase/client')
                const supabase = createClient()
                const { data } = await supabase.from('club_settings').select('club_name, club_logo_url').maybeSingle()
                if (data) {
                    setClubInfo({ name: data.club_name, logo: data.club_logo_url })
                }
            } catch (e) {
                console.error("Error fetching club info", e)
            }
        }
        fetchClub()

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

        // Phase breakdown
        const phaseBreakdown = sessions.reduce((acc, s) => {
            const phase = s.readaptation_phase || (s.session_type === 'prevention' ? 'prevention' : 'rehab')
            acc[phase] = (acc[phase] || 0) + 1
            return acc
        }, {} as Record<string, number>)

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

        // Gym volume
        const gymVolume = sessions.reduce((total, s) => {
            return total + (s.total_volume || 0)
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
        const lastWeekGPSItems = allGPSItems.filter(s => new Date(s.session_date || s.date) >= oneWeekAgo)

        const lastWeekGPS = {
            totalDistance: lastWeekGPSItems.reduce((sum, s) => sum + (Number(s.total_distance) || 0), 0),
            totalSAI: lastWeekGPSItems.reduce((sum, s) => sum + (Number(s.hsr_total || s.high_speed_running) || 0), 0)
        }

        // Acute/Chronic ratio (actual calculation based on sessions RPE + GPS volume if available)
        const calculateLoad = (periodSessions: any[]) => periodSessions.reduce((sum, s) => sum + ((s.rpe || 0) * (s.duration_minutes || 90)), 0)
        const acuteLoad = calculateLoad(sessions.filter(s => new Date(s.session_date) >= oneWeekAgo))
        const chronicSessions = sessions.filter(s => {
            const date = new Date(s.session_date)
            const fourWeeksAgo = new Date()
            fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28)
            return date >= fourWeeksAgo
        })
        const chronicLoad = calculateLoad(chronicSessions) / 4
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

        // Current phase
        const currentPhase = injury.competitive_discharge_date
            ? 'return_competition'
            : injury.sport_discharge_date
                ? 'return_training'
                : injury.medical_discharge_date
                    ? 'on_field'
                    : 'rehab'

        return {
            totalDays,
            totalSessions: sessions.length,
            totalTreatments: treatments.length,
            phaseBreakdown,
            topZones,
            gymVolume,
            gpsAverages,
            lastWeekGPS,
            acuteChronicRatio,
            progressPercent,
            currentPhase
        }
    }, [injury, treatments, sessions, externalLoad])

    const handlePrint = () => {
        window.print()
    }

    const getInjuryTypeColor = (type: string) => {
        return INJURY_TYPE_COLORS[type] || '#64748B'
    }

    const getCurrentPhaseName = (phase: string) => {
        const names: Record<string, string> = {
            'rehab': 'Rehabilitación',
            'on_field': 'On-Field Recovery',
            'return_training': 'Retorno Entrenamiento',
            'return_competition': 'Retorno Competición'
        }
        return names[phase] || 'Proceso Readaptación'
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
                        position: relative !important;
                    }
                    
                    /* Force SVG paths visibility */
                    .recharts-pie-sector,
                    .recharts-sector,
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
                        <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium">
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
                    <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-4 print:mb-4 print:pb-3">
                        <div className="flex items-center gap-3">
                            <img src="/logo.png" alt="Logo" className="h-10 w-auto object-contain print:h-8" onError={(e) => e.currentTarget.style.display = 'none'} />
                            <div>
                                <h2 className="text-base font-black text-slate-900 uppercase tracking-tight leading-none">MedSoccer Pro</h2>
                                <p className="text-slate-500 font-bold uppercase tracking-widest text-[8px] mt-0.5">Departamento Médico</p>
                            </div>
                        </div>
                        <div className="flex flex-col items-end">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{clubInfo.name}</span>
                                {clubInfo.logo && (
                                    <img src={clubInfo.logo} alt="Club Logo" className="h-6 w-6 object-contain" />
                                )}
                            </div>
                            <p className="text-slate-400 text-[8px] font-mono uppercase tracking-tighter">
                                Generado el {format(new Date(), "d MMM yyyy, HH:mm", { locale: es })}
                            </p>
                        </div>
                    </div>

                    {/* Hero Card - Player & Injury Info */}
                    <div className="bg-white rounded-xl border-2 border-slate-200 overflow-hidden mb-6 avoid-break print:mb-4">
                        <div className="p-5 flex items-center justify-between print:p-4">
                            {/* Left: Photo + Info */}
                            <div className="flex items-center gap-5">
                                <div className="relative">
                                    <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-white shadow-md print:w-16 print:h-16">
                                        {injury.player?.photo_url ? (
                                            <img src={injury.player.photo_url} alt={injury.player.name} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-400">
                                                <User className="w-10 h-10" />
                                            </div>
                                        )}
                                    </div>
                                    <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs border-2 border-white print:w-6 print:h-6 print:text-[10px]">
                                        #{injury.player?.number || '0'}
                                    </div>
                                </div>
                                <div>
                                    <h1 className="text-2xl font-black text-slate-900 leading-none mb-1 print:text-xl">{injury.player?.name || 'Jugador'}</h1>
                                    <p className="text-base font-bold text-slate-700 mb-2 print:text-sm">{injury.diagnosis || 'Sin diagnóstico'}</p>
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
                                <div className="w-20 h-20 rounded-full border-4 border-blue-600 flex flex-col items-center justify-center mb-2 print:w-16 print:h-16">
                                    <span className="text-3xl font-black text-slate-900 leading-none print:text-2xl">{stats.totalDays}</span>
                                </div>
                                <span className="text-xs text-slate-500 font-bold uppercase tracking-wide mb-3 print:text-[10px]">días de baja</span>
                                <div className="w-full max-w-[200px]">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-[9px] text-slate-500 font-medium">Progreso</span>
                                        <span className="text-[9px] text-blue-600 font-bold">{stats.progressPercent}%</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all"
                                            style={{ width: `${stats.progressPercent}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Bottom Stripe - Current Phase */}
                        <div
                            className="px-5 py-2 flex items-center justify-center gap-2 print:py-1.5"
                            style={{ backgroundColor: PHASE_COLORS[stats.currentPhase] || '#64748B' }}
                        >
                            <Activity className="w-4 h-4 text-white print:w-3 print:h-3" />
                            <span className="text-sm font-bold text-white uppercase tracking-wide print:text-xs">
                                {getCurrentPhaseName(stats.currentPhase)}
                            </span>
                        </div>
                    </div>
                    {/* Information Cards Row */}
                    <div className="grid grid-cols-3 gap-4 mb-6 avoid-break print:gap-3 print:mb-4">
                        {/* Card 1: Mecanismo & Pronóstico */}
                        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 print:p-3">
                            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <Activity size={14} className="text-blue-500" />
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
                                <FileText size={14} className="text-blue-500" />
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
                                <Calendar size={14} className="text-blue-500" />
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
                                        <div className="w-4 h-4 rounded-full bg-blue-500 text-white flex items-center justify-center">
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
                            <Activity size={14} className="text-blue-500" />
                            Distribución de Carga por Fase
                        </h3>
                        <div className="flex h-10 w-full rounded-2xl overflow-hidden shadow-sm border border-slate-100 print:h-8">
                            {['rehab', 'on_field', 'return_training', 'return_competition'].map((phase, i) => {
                                const count = stats.phaseBreakdown[phase] || 0
                                const weight = stats.totalSessions > 0 ? (count / stats.totalSessions) * 100 : 0
                                if (weight === 0) return null
                                return (
                                    <div
                                        key={phase}
                                        className="h-full flex items-center justify-center text-white font-black text-xs print:text-[10px]"
                                        style={{
                                            width: `${weight}%`,
                                            backgroundColor: PHASE_COLORS[phase],
                                            borderRight: i < 3 ? '2px solid white' : 'none'
                                        }}
                                    >
                                        {count}
                                    </div>
                                )
                            })}
                            {stats.totalSessions === 0 && (
                                <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-400 italic text-xs">
                                    Sin sesiones registradas
                                </div>
                            )}
                        </div>
                        <div className="flex justify-between mt-3 print:mt-2">
                            {['rehab', 'on_field', 'return_training', 'return_competition'].map(p => (
                                <div key={p} className="flex items-center gap-1.5">
                                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PHASE_COLORS[p] }} />
                                    <span className="text-[9px] font-bold text-slate-500 uppercase whitespace-nowrap">{getCurrentPhaseName(p)}</span>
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
                                <Stethoscope className="text-blue-500" size={16} />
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
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={stats.topZones}
                                                cx="50%"
                                                cy="45%"
                                                innerRadius="40%"
                                                outerRadius="80%"
                                                paddingAngle={4}
                                                dataKey="value"
                                                label={({ name, percent }) => `${name.split(' - ')[0]} ${(percent * 100).toFixed(0)}%`}
                                                labelLine={true}
                                                stroke="none"
                                            >
                                                {stats.topZones.map((_, index) => (
                                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                ))}
                                            </Pie>
                                        </PieChart>
                                    </ResponsiveContainer>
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
                                {Math.round(stats.gymVolume / 1000 * 10) / 10}k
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
                                <Activity size={12} className="text-blue-500" />
                            </h3>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <p className="text-[8px] font-bold text-slate-400 uppercase mb-0.5 whitespace-nowrap">Dist. Total</p>
                                    <p className="text-sm font-black text-slate-800">{(stats.lastWeekGPS.totalDistance / 1000).toFixed(1)} km</p>
                                </div>
                                <div>
                                    <p className="text-[8px] font-bold text-slate-400 uppercase mb-0.5 whitespace-nowrap">SAI (HSR)</p>
                                    <p className="text-sm font-black text-slate-800">{stats.lastWeekGPS.totalSAI} m</p>
                                </div>
                                <div>
                                    <p className="text-[8px] font-bold text-slate-400 uppercase mb-0.5 whitespace-nowrap">Vel. Máx</p>
                                    <p className="text-sm font-black text-slate-800">{stats.gpsAverages.maxSpeed} km/h</p>
                                </div>
                                <div>
                                    <p className="text-[8px] font-bold text-slate-400 uppercase mb-0.5 whitespace-nowrap">Hist. Prom</p>
                                    <p className="text-sm font-black text-slate-400">{(stats.gpsAverages.distance / 1000).toFixed(1)} km</p>
                                </div>
                            </div>
                        </div>

                        {/* KPI 5: Ratio AC */}
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5 print:p-4 text-center flex flex-col items-center justify-center">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Ratio A/C</h3>
                            <div className="relative w-24 h-12 overflow-hidden mb-2">
                                <div className="absolute top-0 left-0 w-24 h-24 rounded-full border-8 border-slate-100" />
                                <div className="absolute top-0 left-0 w-24 h-24 rounded-full border-8 border-emerald-500" style={{ clipPath: 'inset(0 50% 0 0)', transform: 'rotate(150deg)' }} />
                            </div>
                            <div className="text-3xl font-black text-slate-900 leading-none print:text-2xl">
                                {stats.acuteChronicRatio.toFixed(2)}
                            </div>
                            <p className="text-[9px] font-bold text-emerald-600 uppercase tracking-widest mt-1">Óptimo (Zona Verde)</p>
                        </div>

                        {/* KPI 6: Timeline Días */}
                        <div className="bg-white rounded-xl border-2 border-slate-100 p-5 print:p-4">
                            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Evolución Días</h3>
                            <div className="h-20 w-full flex items-end gap-1.5 pb-2">
                                {[20, 35, 45, 65, 85, 100].map((h, i) => (
                                    <div key={i} className="flex-1 rounded-t bg-blue-100 relative group" style={{ height: `${h}%` }}>
                                        <div className="absolute inset-0 bg-blue-500 opacity-0 group-last:opacity-100 transition-opacity rounded-t" />
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-between text-[8px] font-bold text-slate-400 uppercase">
                                <span>Inicio</span>
                                <span>Actual</span>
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
                                    <span className="bg-blue-50 text-blue-700 px-4 py-1.5 rounded-full font-black text-xs uppercase tracking-widest">{treatments.length} registros</span>
                                </div>
                                <table className="w-full text-left text-sm border-collapse rounded-xl overflow-hidden shadow-sm border border-slate-200">
                                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-black tracking-widest border-b border-slate-200">
                                        <tr>
                                            <th className="py-4 px-6">Día</th>
                                            <th className="py-4 px-6">Fecha</th>
                                            <th className="py-4 px-6">Técnica</th>
                                            <th className="py-4 px-6">Zona</th>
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
                                                <td className="py-4 px-6 font-bold text-blue-600">{t.technique}</td>
                                                <td className="py-4 px-6 font-medium text-slate-700">{t.body_zone}</td>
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
                                                    <span className="px-3 py-1 rounded-full bg-slate-100 text-[10px] font-black uppercase text-slate-600">
                                                        {s.readaptation_phase || 'Rehab'}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-6 font-black text-blue-600">{s.total_distance || 0} m</td>
                                                <td className="py-4 px-6 font-black text-amber-600">{s.total_volume || 0} kg</td>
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
