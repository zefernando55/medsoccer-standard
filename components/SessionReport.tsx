'use client'

import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
    Activity,
    Zap,
    Flame,
    Trophy,
    Heart,
    Dumbbell,
    User,
    Timer,
    Footprints,
    Gauge,
    Scale,
    TrendingUp,
    Calendar,
    Clock,
    Box,
    Check,
    Users,
    ChevronDown,
    Weight,
    Target as TargetIcon
} from 'lucide-react'
import { FACILITIES, MATERIALS } from '@/lib/constants'
import ExerciseImage from './ExerciseImage'
import { useMethodology } from '@/hooks/useMethodology'

interface Exercise {
    id: string
    name: string
    type: any
    session_part?: string
    sets?: any
    reps?: any
    kg?: any
    rest?: any
    notes?: any
    duration?: any
}

import { useI18n } from '@/lib/i18n/I18nContext'

interface SessionReportProps {
    forPrint?: boolean
    type: 'readaptation' | 'prevention'
    session: any
    player: any
    players?: any[] // Support multiple players for prevention
    injury: any
    staff: any
    externalLoad?: any
    gpsMaxValues?: any
    gymExercises: Exercise[]
    fieldExercises: Exercise[]
    library?: any[]
    clubSettings?: { name?: string, logo_url?: string | null, logo?: string | null }
}

export default function SessionReport({ 
    type, 
    session, 
    player, 
    players = [], 
    injury, 
    staff, 
    library = [], 
    clubSettings = { name: '', logo: null }, 
    gymExercises = [], 
    fieldExercises = [], 
    externalLoad, 
    gpsMaxValues = { match: {} }, 
    forPrint = false 
}: SessionReportProps) {
    const { t } = useI18n()
    const { phases, getTranslatedName: translatePhase } = useMethodology()
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    if (forPrint && !mounted) return null

    // Helper: Find Image
    const findImage = (name: string) => {
        const ex = library.find(le => le.name === name)
        return ex?.media_url || null
    }

    // Helper: Parse Lists
    const sessionFacilities = (Array.isArray(session.facility) ? session.facility : (session.facility || '').split(',')).filter(Boolean)
    const sessionMaterials = (Array.isArray(session.material) ? session.material : (session.material || '').split(',')).filter(Boolean)
    const allExercises = [...gymExercises, ...fieldExercises]
    const hasGps = !!externalLoad

    // Metrics
    const internalLoadValue = (session.rpe || 0) * (session.duration_minutes || 0)
    const ratio = session.ac_ratio || '1.15' // Fallback to a placeholder if not provided

    const gymVolume = gymExercises.reduce((sum, ex) => {
        const kg = parseFloat(ex.kg) || 0
        const sets = parseInt(ex.sets as any) || 0
        const reps = parseInt(ex.reps as any) || 0
        return sum + (kg * sets * reps)
    }, 0)

    // Helper: Phase Color (explicit hex) for Header Background
    const getPhaseColor = (p: string) => {
        const phName = (p || '').toLowerCase()


        // Find phase in methodology
        const phase = phases.find(ph =>
            translatePhase(ph).toLowerCase() === phName ||
            ph.name_es.toLowerCase() === phName ||
            ph.name_en.toLowerCase() === phName
        )

        if (phase?.color) {
            // If we have a color from DB, use it as a solid background or try to build a gradient
            // For report aesthetics, we use the hex color but can apply a slight darkening for gradient
            return `bg-[${phase.color}]`
        }

        if (type === 'prevention') return 'bg-gradient-to-r from-zinc-900 to-zinc-800'

        // Fallback or specific hardcoding if needed
        if (phName.includes('rehabilitacion') || phName.includes('rehabilitación')) return 'bg-gradient-to-r from-red-700 to-red-600 shadow-red-900/20'
        if (phName.includes('field') || phName.includes('campo')) return 'bg-gradient-to-r from-emerald-600 to-emerald-500 shadow-emerald-900/20'
        if (phName.includes('training') || phName.includes('entrenamiento')) return 'bg-gradient-to-r from-primary to-primary/50 shadow-primary/20'
        return 'bg-gradient-to-r from-primary to-primary/50'
    }

    const getPhaseStyles = (p: string) => {
        const phName = (p || '').toLowerCase()
        const phase = phases.find(ph =>
            translatePhase(ph).toLowerCase() === phName ||
            ph.name_es.toLowerCase() === phName ||
            ph.name_en.toLowerCase() === phName
        )
        if (phase?.color) {
            return { backgroundColor: phase.color }
        }
        return {}
    }

    // GPS Percentage Helper
    const renderMetricWithPct = (label: string, value: any, unit: string, key: string, isSmall = false) => {
        if (!externalLoad) return null
        let valNum = Number(value || 0)
        if (key === 'running_imbalance' && valNum > 100) valNum = valNum / 100

        let pct: number | null = null
        const referenceValue = key === 'running_imbalance' && gpsMaxValues?.match?.[key] > 100
            ? gpsMaxValues.match[key] / 100
            : gpsMaxValues?.match?.[key]

        if (referenceValue && referenceValue > 0) {
            pct = (valNum / referenceValue) * 100
        }

        const getIntensityColor = (p: number) => {
            if (p >= 40 && p <= 60) return 'bg-emerald-600'
            if ((p > 20 && p < 40) || (p > 60 && p < 80)) return 'bg-orange-500'
            return 'bg-red-600'
        }

        return (
            <div className={`flex flex-col ${isSmall ? 'gap-0.5' : 'gap-1'} w-full`}>
                <div className="flex items-center justify-between w-full pr-1">
                    <p className="text-[6px] font-black text-slate-400 uppercase tracking-tighter truncate max-w-[70%]">{label}</p>
                    {pct !== null && (
                        <span className={`text-[7px] font-black px-1 py-0.5 rounded-full text-white ${getIntensityColor(pct)} leading-none shadow-sm shrink-0`}>
                            {pct.toFixed(0)}%
                        </span>
                    )}
                </div>
                <div className="flex items-baseline gap-0.5">
                    <span className={`${isSmall ? 'text-[9px]' : 'text-xs'} font-black text-slate-800 leading-none`}>
                        {valNum.toFixed(key === 'total_distance' || key === 'player_load' ? 2 : (unit === 'km/h' || unit === 'm/min' || key === 'running_imbalance' ? 1 : 0))}
                    </span>
                    <span className="text-[6px] text-slate-400 font-bold uppercase">{unit}</span>
                </div>
            </div>
        )
    }

    const getLabelColor = (label: string) => {
        const l = (label || '').toUpperCase()
        if (l.includes('PARTIDO') || l === 'MD') return 'bg-rose-500 text-white'
        if (l.includes('MD-1')) return 'bg-amber-500 text-white'
        if (l.includes('MD-2')) return 'bg-orange-500 text-white'
        if (l.includes('MD-3')) return 'bg-purple-500 text-white'
        if (l.includes('MD-4')) return 'bg-primary/50 text-white'
        if (l.includes('MD+1') || l.includes('MD+2')) return 'bg-emerald-500 text-white'
        return 'bg-slate-500 text-white'
    }

    // Days since injury
    const daysSinceInjury = injury ? Math.floor((new Date().getTime() - new Date(injury.injury_date).getTime()) / (1000 * 3600 * 24)) : 0

    // Helper: Session Part Styles
    const getPartStyle = (part?: string) => {
        const p = (part || '').toLowerCase()
        if (p.includes('calentamiento')) return 'bg-blue-100 text-primary border-blue-200'
        if (p.includes('principal')) return 'bg-emerald-100 text-emerald-700 border-emerald-200'
        if (p.includes('circuito')) return 'bg-amber-100 text-amber-700 border-amber-200'
        if (p.includes('complementario')) return 'bg-purple-100 text-purple-700 border-purple-200'
        return 'bg-slate-100 text-slate-700 border-slate-200'
    }

    const staffMember = Array.isArray(staff)
        ? staff.find((s: any) => s.id === session.staff_id)
        : (staff?.id === session.staff_id ? staff : null)

    const content = (
        <div 
            id={forPrint ? "session-report-print" : undefined} 
            className={`${forPrint ? 'printing-portal' : ''} w-[210mm] h-[297mm] bg-white text-slate-900 p-[10mm] pb-[15mm] relative shadow-none mx-auto overflow-hidden box-border font-sans flex flex-col gap-2`}
        >

            {/* Branding Header (App Logo + Team) */}
            <div className="flex justify-between items-center mb-1 border-b border-slate-100 pb-2">
                <div className="flex items-center gap-1.5 opacity-80">
                    <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center">
                        <img
                            src="/logo.png"
                            alt="MedSoccer Pro"
                            className="w-full h-full object-contain"
                            onError={(e: any) => e.target.src = 'https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/activity.svg'}
                        />
                    </div>
                    <span className="text-[12px] font-black tracking-tighter text-[#1e293b]">MEDSOCCER <span className="text-[#2563eb] italic">PRO</span></span>
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#1e293b] italic">
                        {clubSettings?.name?.toUpperCase() || t('report.team_label')}
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center border border-slate-200 p-0.5">
                        {clubSettings?.logo_url || clubSettings?.logo ? (
                            <img src={clubSettings.logo_url || clubSettings?.logo || ''} alt="Club" className="w-full h-full object-contain" />
                        ) : (
                            <Trophy className="w-4 h-4 text-slate-400" />
                        )}
                    </div>
                </div>
            </div>

            {/* 1. TOP HEADER CARD (Player + Injury) */}
            <div
                className={`rounded-[1.5rem] shadow-lg text-white overflow-hidden relative shrink-0 border border-white/10 ${getPhaseColor(session.phase)}`}
                style={getPhaseStyles(session.phase)}
            >
                <div className="absolute inset-0 bg-black/5"></div>

                {type === 'readaptation' ? (
                    <div className="relative p-6 flex items-center justify-between">
                        {/* Left: Player */}
                        <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md border-2 border-white/40 overflow-hidden shadow-2xl">
                                {player?.photo_url ? (
                                    <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-2xl font-black">{player?.name?.charAt(0)}</div>
                                )}
                            </div>
                            <div>
                                <p className="text-white/60 font-black text-[10px] uppercase tracking-widest leading-none mb-1">#{player?.number || '1'}</p>
                                <h1 className="text-3xl font-black leading-none mb-1">{player?.name || t('report.player_name_placeholder')}</h1>
                                <p className="text-[10px] font-bold text-white/50 uppercase tracking-wider flex items-center gap-1.5">
                                    <Activity className="w-3 h-3" /> {t('report.current_phase')}: {session.phase || t('report.rehab')}
                                </p>
                            </div>
                        </div>

                        {/* Center: Diagnosis */}
                        <div className="flex-1 max-w-md mx-8">
                            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-4 border border-white/10 flex items-center justify-between group">
                                <div>
                                    <h4 className="text-sm font-black text-white/90 truncate max-w-[280px]">{injury?.diagnosis || t('report.routine_control')}</h4>
                                    <p className="text-[10px] font-bold text-white/50 mt-0.5">{injury ? new Date(injury.injury_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '-'}</p>
                                </div>
                                <ChevronDown className="w-4 h-4 text-white/20" />
                            </div>
                        </div>

                        {/* Right: Days */}
                        <div className="text-right">
                            <div className="text-4xl font-black leading-none">{daysSinceInjury}</div>
                            <p className="text-[8px] font-black uppercase tracking-[0.2em] text-white/60 mt-1">{t('report.days_off')}</p>
                        </div>
                    </div>
                ) : (
                    <div className="relative p-5 flex flex-col justify-between h-full">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shrink-0">
                                    <Users className="w-7 h-7 text-white" />
                                </div>
                                <div>
                                    <h1 className="text-xl font-black tracking-tight leading-tight">
                                        {session.objective || t('report.no_objective')}
                                        <span className="text-white/40 ml-2 text-sm font-bold">
                                            {session.session_date ? new Date(session.session_date).toLocaleDateString('es-ES') : ''}
                                        </span>
                                    </h1>
                                    <p className="text-white/40 text-[8px] font-black uppercase tracking-[0.2em]">{t('session_form.prevention_session')}</p>
                                </div>
                            </div>
                        </div>

                        {/* Players list */}
                        <div className="bg-white/5 backdrop-blur-sm rounded-xl p-2 border border-white/10">
                            <div className="text-[7px] font-black text-white/30 truncate uppercase tracking-widest mb-1.5 flex items-center gap-1">
                                <Users className="w-2 h-2" /> {t('report.players_attending')} ({players.length})
                            </div>
                            <div className="flex flex-wrap gap-2 max-h-[60px] overflow-y-auto no-scrollbar">
                                {players.map((p: any) => (
                                    <div key={p.id} className="flex items-center gap-1.5 bg-white/10 px-2 py-1 rounded-lg border border-white/5 shrink-0">
                                        <div className="w-5 h-5 rounded-full bg-white/20 border border-white/20 overflow-hidden shrink-0">
                                            {p.photo_url ? (
                                                <img src={p.photo_url} alt={p.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="text-[8px] font-black w-full h-full flex items-center justify-center">{p.name.charAt(0)}</span>
                                            )}
                                        </div>
                                        <span className="text-[8px] font-black whitespace-nowrap">{p.name}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* 2. SUMMARY CARDS ROW (4 Cols) */}
            <div className="grid grid-cols-4 gap-2.5 shrink-0 h-[135px]">

                {/* Card 1: Datos Generales */}
                <div className="card bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex flex-col shadow-sm h-full overflow-hidden">
                    <div className="flex items-center gap-1.5 mb-1.5 opacity-50">
                        <Calendar className="w-2.5 h-2.5" />
                        <span className="text-[7px] font-black uppercase tracking-widest">{t('report.general_data')}</span>
                    </div>
                    <div className="bg-white rounded-lg p-1 border border-slate-100 text-center mb-1.5">
                        <span className="text-[9px] font-bold text-slate-800 tracking-tight">{new Date(session.session_date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 mb-1.5">
                        <div className="bg-white rounded-lg p-1 border border-slate-100 flex items-center justify-center gap-1">
                            <Clock className="w-2.5 h-2.5 text-slate-400" />
                            <span className="text-[9px] font-bold tracking-tight">{session.session_time}</span>
                        </div>
                        <div className="bg-white rounded-lg p-1 border border-slate-100 flex items-center justify-center gap-1">
                            <Activity className="w-2.5 h-2.5 text-slate-400" />
                            <span className="text-[9px] font-bold leading-none tracking-tight">{session.duration_minutes}'</span>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                        <div className="bg-white rounded-lg p-0.5 border border-slate-100 text-center">
                            <div className="text-[5px] text-slate-400 font-bold uppercase tracking-tighter">{t('report.session').toUpperCase()}</div>
                            <div className="text-[9px] font-black text-slate-800 leading-none">{session.session_number}</div>
                        </div>
                        <div className="bg-white rounded-lg p-0.5 border border-slate-100 text-center">
                            <div className="text-[5px] text-slate-400 font-bold uppercase tracking-tighter">{t('report.micro').toUpperCase()}</div>
                            <div className="text-[9px] font-black text-slate-800 leading-none">{session.microcycle}</div>
                        </div>
                    </div>
                    <div className="mt-auto pt-1.5 border-t border-slate-200/50">
                        <div className="text-[5px] text-slate-400 font-black uppercase mb-0.5">{t('report.responsible')}</div>
                        <div className="text-[8px] font-black text-slate-700 leading-none truncate">
                            {staffMember ? `${staffMember.first_name} ${staffMember.last_name}` : t('report.not_assigned')}
                        </div>
                    </div>
                </div>

                {/* Card 2: Objetivos y Fase */}
                <div className="card bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex flex-col shadow-sm h-full overflow-hidden">
                    <div className="flex items-center gap-1.5 mb-1.5 opacity-50">
                        <TargetIcon className="w-2.5 h-2.5" />
                        <span className="text-[7px] font-black uppercase tracking-widest">{t('report.objectives_phase')}</span>
                    </div>
                    <div className="flex-1 space-y-1.5 overflow-hidden">
                        <div className="bg-white rounded-lg p-1.5 border border-slate-100 min-h-[40px] flex flex-col">
                            <p className="text-[5px] font-black text-slate-400 uppercase mb-0.5 leading-none">{t('report.objective')}</p>
                            <p className="text-[8px] font-bold text-slate-600 leading-tight line-clamp-2">
                                {session.objective || t('report.no_objective')}
                            </p>
                        </div>
                        <div className="bg-white rounded-lg p-1.5 border border-slate-100 min-h-[40px] flex flex-col">
                            <p className="text-[5px] font-black text-slate-400 uppercase mb-0.5 leading-none">{t('report.observations')}</p>
                            <p className="text-[8px] font-bold text-slate-600 leading-tight italic line-clamp-2">
                                {session.observations || t('session_form.no_observations')}
                            </p>
                        </div>
                    </div>
                    <div className="mt-1.5 flex gap-1">
                        <div className="bg-primary/5 text-primary rounded-[4px] px-1.5 py-0.5 text-[6px] font-black border border-primary/10 tracking-widest leading-none">
                            {session.work_type?.toUpperCase()}
                        </div>
                        <div className="bg-slate-200 rounded-[4px] px-1.5 py-0.5 text-[6px] font-black text-slate-600 border border-slate-300 tracking-widest leading-none">
                            {session.phase?.toUpperCase() || 'N/A'}
                        </div>
                    </div>
                </div>

                {/* Card 3: Recursos */}
                <div className="card bg-slate-50 border border-slate-200 rounded-2xl flex flex-col shadow-sm overflow-hidden h-full">
                    <div className="bg-slate-100 p-2 border-b border-slate-200 flex items-center gap-1.5">
                        <Box className="w-2.5 h-2.5 text-slate-500" />
                        <span className="text-[7px] font-black uppercase tracking-widest text-slate-500">{t('session_form.resources')}</span>
                    </div>
                    <div className="p-2 space-y-2 overflow-y-auto no-scrollbar">
                        <div>
                            <div className="text-[5px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">{t('report.facility')}</div>
                            <div className="flex flex-wrap gap-0.5">
                                {sessionFacilities.length > 0 ? sessionFacilities.map((f: string) => (
                                    <span key={f} className="text-[7px] font-bold bg-white border border-slate-200 text-slate-700 px-1 py-0.5 rounded shadow-sm leading-none">{f}</span>
                                )) : <span className="text-[7px] text-slate-400 italic">No especificado</span>}
                            </div>
                        </div>
                        <div>
                            <div className="text-[5px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">{t('report.material')}</div>
                            <div className="flex flex-wrap gap-0.5">
                                {sessionMaterials.length > 0 ? sessionMaterials.map((m: string) => (
                                    <span key={m} className="text-[7px] font-bold bg-orange-50 border border-orange-100 text-orange-700 px-1 py-0.5 rounded shadow-sm leading-none">{m}</span>
                                )) : <span className="text-[7px] text-slate-400 italic">Sin material</span>}
                            </div>
                        </div>
                    </div>
                </div>


                {/* Card 4: Carga e Impacto o Gym Volume */}
                {gymVolume > 0 ? (
                    <div className="card bg-primary rounded-[1.5rem] p-3 flex flex-col justify-between text-white shadow-lg relative overflow-hidden h-full">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full blur-2xl -mr-12 -mt-12 pointer-events-none"></div>

                        <div className="flex items-center gap-1.5 mb-0.5">
                            <div className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center">
                                <Weight className="w-3.5 h-3.5 text-white" />
                            </div>
                            <div>
                                <h4 className="text-[8px] font-black uppercase tracking-widest leading-none mb-0.5">{t('report.session_volume')}</h4>
                                <p className="text-[5px] font-black text-white/50 tracking-tighter uppercase leading-none">{t('report.mechanical_effort')}</p>
                            </div>
                        </div>

                        <div className="my-1">
                            <div className="text-3xl font-black tracking-tighter leading-none">{gymVolume.toLocaleString()} <span className="text-[8px] font-black text-white/40 uppercase tracking-widest ml-1">KG</span></div>
                        </div>

                        <div className="mt-auto border-t border-white/10 pt-1.5 flex items-center justify-between">
                            <div className="text-[6px] font-black opacity-80 uppercase tracking-wider">{gymExercises.length} {t('report.exercises').toUpperCase()}</div>
                            <div className="text-[5px] font-black opacity-40 uppercase tracking-tighter">Σ (SETS * REPS * KG)</div>
                        </div>
                    </div>
                ) : (
                    <div className="card bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex flex-col shadow-sm relative overflow-hidden h-full">
                        <div className="text-[7px] font-black uppercase tracking-widest text-slate-500 mb-2">{t('report.load_performance')}</div>

                        <div className="bg-white rounded-lg border border-slate-100 p-1.5 mb-1.5 flex justify-between items-center">
                            <span className="text-[7px] font-bold text-slate-500">{t('report.perceived_rpe').toUpperCase()}</span>
                            <span className={`text-[10px] font-black px-1 py-0.5 rounded ${session.rpe > 7 ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>{session.rpe || 0}/10</span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 mt-auto">
                            <div className="bg-white rounded-lg border border-slate-100 p-1.5 flex flex-col items-center justify-center col-span-2">
                                <span className="text-[6px] font-black text-slate-400 uppercase block mb-0.5 tracking-tighter">{t('report.internal_load')}</span>
                                <span className="text-base font-black text-slate-800 leading-none">{internalLoadValue} <span className="text-[7px] text-slate-400 font-bold ml-0.5">ua</span></span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* 3. EXERCISES GRID (4 Columns) */}
            <div className="flex-1 overflow-hidden flex flex-col">
                <div className="flex items-center gap-3 mb-2">
                    <div className="h-px flex-1 bg-slate-100"></div>
                    <h2 className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-400">{t('session_form.parts.Parte Principal') || 'Parte Principal'}</h2>
                    <div className="h-px flex-1 bg-slate-100"></div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    {allExercises.slice(0, 12).map((ex, i) => {
                        const img = findImage(ex.name)
                        const styleClass = getPartStyle(ex.session_part)

                        return (
                            <div key={i} className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden h-[140px] shadow-sm">
                                <div className={`text-[6px] px-1.5 py-0.5 font-black uppercase text-center border-b border-black/5 truncate leading-none ${styleClass}`}>
                                    {t(`session_form.parts.${ex.session_part}` as any) || ex.session_part || 'Principal'}
                                </div>
                                <div className="flex-1 bg-slate-50 relative overflow-hidden flex items-center justify-center p-1">
                                    <ExerciseImage src={img} name={ex.name} isPrint={forPrint} />
                                </div>
                                <div className="p-1.5 bg-white border-t border-slate-100">
                                    <p className="text-[7px] font-black text-slate-800 leading-none uppercase truncate mb-1">{ex.name}</p>
                                    <div className="flex gap-2 text-[7px] text-slate-500 font-bold leading-none">
                                        {ex.sets && <span>S:<span className="text-slate-900 ml-0.5">{ex.sets}</span></span>}
                                        {ex.reps && <span>R:<span className="text-slate-900 ml-0.5">{ex.reps}</span></span>}
                                        {ex.duration && <span>T:<span className="text-slate-900 ml-0.5">{ex.duration}</span></span>}
                                        {ex.kg && <span>KG:<span className="text-slate-900 ml-0.5">{ex.kg}</span></span>}
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* 4. GPS SECTION - LIGHT THEME */}
            {hasGps && (
                <div className="shrink-0 bg-slate-50 rounded-[1.5rem] p-4 text-slate-900 shadow-sm border border-slate-200 relative overflow-hidden mt-2 h-[200px] flex flex-col justify-between [break-inside:avoid]">
                    {/* Header */}
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2 mb-2">
                        <div className="flex items-center gap-2">
                            <div className="p-1.5 bg-blue-100 rounded-lg border border-blue-200">
                                <Activity className="w-3.5 h-3.5 text-primary" />
                            </div>
                            <div>
                                <h3 className="font-black text-sm uppercase tracking-tight text-slate-800">
                                    {t('report.external_load_gps')}
                                    {externalLoad.session_label && (
                                        <span className={`ml-2 px-2 py-0.5 ${getLabelColor(externalLoad.session_label)} text-[8px] rounded-full align-middle`}>
                                            {externalLoad.session_label}
                                        </span>
                                    )}
                                </h3>
                                <p className="text-slate-400 text-[8px] italic">{t('report.auto_sync')}</p>
                            </div>
                        </div>
                        <div className="flex gap-6">
                            <div className="text-right min-w-[80px]">
                                {renderMetricWithPct(t('report.total_volume'), externalLoad.total_distance, 'm', 'total_distance')}
                            </div>
                            <div className="text-right min-w-[80px]">
                                {renderMetricWithPct(t('report.player_load'), externalLoad.player_load, 'ua', 'player_load')}
                            </div>
                        </div>
                    </div>

                    {/* 4 Block Grid */}
                    <div className="grid grid-cols-4 gap-3 h-full">
                        {/* Block 1: Intensity */}
                        <div className="bg-white rounded-xl p-2.5 border border-slate-200 flex flex-col justify-between shadow-sm">
                            <div className="flex items-center gap-1.5 mb-1">
                                <Zap className="w-3 h-3 text-yellow-500" />
                                <span className="text-[7px] uppercase font-black text-slate-400 tracking-wider font-sans">{t('report.intensity')}</span>
                            </div>
                            <div className="space-y-2 flex-1 flex flex-col justify-center">
                                {renderMetricWithPct(t('report.dist_min'), externalLoad.total_distance_min, 'm/min', 'total_distance_min', true)}
                                {renderMetricWithPct(t('report.max_speed'), externalLoad.max_speed, 'km/h', 'max_speed', true)}
                            </div>
                        </div>

                        {/* Block 2: HSR */}
                        <div className="bg-white rounded-xl p-2.5 border border-slate-200 col-span-1 shadow-sm flex flex-col">
                            <div className="flex items-center gap-1.5 mb-2">
                                <Flame className="w-3 h-3 text-orange-600" />
                                <span className="text-[7px] uppercase font-black text-slate-400 tracking-wider font-sans">{t('report.hsr')}</span>
                            </div>
                            <div className="mb-2">
                                {renderMetricWithPct(t('report.hsr_total'), externalLoad.hsr_total, 'm', 'hsr_total', true)}
                            </div>
                            <div className="grid grid-cols-3 gap-1 mt-auto">
                                <div className="bg-slate-50 rounded p-1 text-center border border-slate-100 flex flex-col items-center">
                                    <p className="text-[5px] font-black text-slate-400 uppercase leading-none mb-0.5">21-24</p>
                                    <p className="text-[8px] font-black text-slate-700 leading-none">{externalLoad.hsr_21_24}</p>
                                </div>
                                <div className="bg-slate-50 rounded p-1 text-center border border-slate-100 flex flex-col items-center">
                                    <p className="text-[5px] font-black text-slate-400 uppercase leading-none mb-0.5">24-28</p>
                                    <p className="text-[8px] font-black text-slate-700 leading-none">{externalLoad.hsr_24_28}</p>
                                </div>
                                <div className="bg-slate-50 rounded p-1 text-center border border-slate-100 flex flex-col items-center">
                                    <p className="text-[5px] font-black text-slate-400 uppercase leading-none mb-0.5">+28</p>
                                    <p className="text-[8px] font-black text-slate-900 leading-none">{externalLoad.hsr_plus_28}</p>
                                </div>
                            </div>
                        </div>

                        {/* Block 3: Neuromuscular */}
                        <div className="bg-white rounded-xl p-2.5 border border-slate-200 shadow-sm flex flex-col">
                            <div className="flex items-center gap-1.5 mb-2">
                                <TargetIcon className="w-3 h-3 text-purple-600" />
                                <span className="text-[7px] uppercase font-black text-slate-400 tracking-wider font-sans">{t('report.neuromuscular')}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 flex-1">
                                {renderMetricWithPct(t('report.acc_plus_3'), externalLoad.accelerations, '', 'accelerations', true)}
                                {renderMetricWithPct(t('report.dcc_plus_3'), externalLoad.decelerations, '', 'decelerations', true)}
                                <div className="col-span-2 mt-auto">
                                    {renderMetricWithPct(t('report.hmld'), externalLoad.hmld, 'm', 'hmld', true)}
                                </div>
                            </div>
                        </div>

                        {/* Block 4: Health */}
                        <div className="bg-white rounded-xl p-2.5 border border-slate-200 shadow-sm flex flex-col">
                            <div className="flex items-center gap-1.5 mb-2">
                                <Heart className="w-3 h-3 text-red-500" />
                                <span className="text-[7px] uppercase font-black text-slate-400 tracking-wider font-sans">{t('report.health')}</span>
                            </div>
                            <div className="space-y-3 flex-1 flex flex-col justify-between">
                                <div className="flex justify-between items-center group">
                                    <div>
                                        <p className="text-[6px] font-black text-slate-400 uppercase leading-none mb-1">{t('report.hr_max')}</p>
                                        <p className="text-sm font-black text-red-600 leading-none">{externalLoad.hr_max} <span className="text-[7px] text-slate-400 font-bold uppercase">bpm</span></p>
                                    </div>
                                    <div className="bg-red-600 px-1.5 py-0.5 rounded-full text-white font-black text-[8px] leading-none shadow-sm">{externalLoad.hr_max_percent}%</div>
                                </div>
                                <div className="grid grid-cols-2 gap-2 mt-auto pt-2 border-t border-slate-100">
                                    {renderMetricWithPct(t('report.red_zone'), externalLoad.red_zone, 'm', 'red_zone', true)}
                                    <div className="flex flex-col gap-1 items-center">
                                        <p className="text-[6px] font-black text-slate-400 uppercase tracking-tighter leading-none">{t('report.imbalance')}</p>
                                        <p className={`text-[8px] font-black px-1.5 py-0.5 rounded-full text-white leading-none shadow-sm ${externalLoad.running_imbalance > 5 || externalLoad.running_imbalance < -5 ? 'bg-red-600' : 'bg-emerald-600'}`}>
                                            {(Number(externalLoad.running_imbalance) > 100 ? Number(externalLoad.running_imbalance) / 100 : Number(externalLoad.running_imbalance)).toFixed(1)}%
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Print Styles */}
            <style jsx global>{`
                @media print {
                    @page { 
                        margin: 0; 
                        size: A4 portrait; 
                    }
                    
                    html, body {
                        margin: 0 !important;
                        padding: 0 !important;
                        background: white !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }

                    /* IRONCLAD: Hide everything except our printing portal */
                    body > *:not(.printing-portal-root) {
                        display: none !important;
                    }

                    .printing-portal-root {
                        display: block !important;
                        visibility: visible !important;
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 210mm !important;
                        z-index: 999999 !important;
                    }

                    .printing-portal {
                        display: flex !important;
                        flex-direction: column !important;
                        width: 210mm !important;
                        height: 297mm !important;
                        margin: 0 !important;
                        padding: 10mm !important;
                    }

                    .lucide { display: inline-block !important; }
                    .no-print { display: none !important; }
                }

                /* UI Styling for non-print */
                @media screen {
                    .printing-portal-root {
                        display: none !important;
                    }
                }
            `}</style>
        </div>
    );

    if (forPrint) {
        return createPortal(
            <div className="printing-portal-root">
                {content}
            </div>,
            document.body
        );
    }

    return content;
}
