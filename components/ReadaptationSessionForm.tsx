'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import {
    Plus, Trash2, Search, Check, User, Dumbbell, Tractor, ChevronDown, ChevronUp,
    Calendar, Clock, Target, Box, Activity, Eye, X, Bell, TrendingUp, Flame,
    Scale, Heart, Zap, Gauge, BarChart3, FileText, Printer, Weight, Users,
    Link as LinkIcon, Image as ImageIcon
} from 'lucide-react'
import Image from 'next/image'
import SessionReport from './SessionReport'
import { EXERCISE_TYPES, FACILITIES, MATERIALS } from '@/lib/constants'
import ExerciseImage from './ExerciseImage'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import { useI18n } from '@/lib/i18n/I18nContext'
import ImageUploader from '@/components/shared/ImageUploader'

// --- Interfaces ---
interface Exercise {
    id: string
    name: string
    sets: number
    reps: string
    kg?: string
    duration?: string
    rest: string
    type: string // Dynamic types now
    session_part?: string
    photo_url?: string
    media_url?: string
}

// Dynamic session parts - will be translated
const SESSION_PARTS = [
    'Calentamiento',
    'Parte Principal',
    'Circuito',
    'Complementario'
]

interface ReadaptationSessionFormProps {
    players: any[]
    activeInjuries: any[]
    exercises: any[]
    staff?: any[]
    onSuccess?: () => void
    initialData?: any
    isEditing?: boolean
    externalLoad?: any
    readOnly?: boolean
}

// Constants imported from @/lib/constants

export default function ReadaptationSessionForm({
    players,
    activeInjuries,
    exercises: libraryExercises = [],
    staff = [],
    onSuccess,
    initialData,
    isEditing = false,
    externalLoad,
    readOnly = false
}: ReadaptationSessionFormProps) {
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [isNewExerciseModalOpen, setIsNewExerciseModalOpen] = useState(false)
    const [showReportPreview, setShowReportPreview] = useState(false)
    const [localLibrary, setLocalLibrary] = useState(libraryExercises) // Local Copy for immediate updates
    const [clubSettings, setClubSettings] = useState<{ name: string, logo: string | null }>({ name: '', logo: null })
    const router = useRouter()
    const supabase = createClient()
    const { t } = useI18n()

    // --- State ---
    const [selectedPlayerId, setSelectedPlayerId] = useState('')
    const [selectedInjuryId, setSelectedInjuryId] = useState('')

    // Exercises
    const [gymExercises, setGymExercises] = useState<Exercise[]>([])
    const [fieldExercises, setFieldExercises] = useState<Exercise[]>([])

    // Historical Sessions for Load Metrics
    const [playerSessions, setPlayerSessions] = useState<any[]>([])

    // Form Data
    const [formData, setFormData] = useState({
        session_date: new Date().toISOString().split('T')[0],
        session_time: '10:00',
        session_number: 1, // Prioridad visibilidad
        microcycle: '',

        objective: '',
        work_type: 'mixed', // gym, field, mixed, other
        phase: '', // Fase de la sesion (user requested)

        facility: [] as string[],
        material: [] as string[],

        duration_minutes: 60,
        rpe: null as number | null, // Default to null so player/staff can fill it
        intensity: 'medium',
        observations: '',
        photo_url: initialData?.photo_url || '',
        staff_id: '',
        session_type: 'readaptation'
    })

    // --- Load Initial Data ---
    useEffect(() => {
        if (initialData) {
            setSelectedPlayerId(initialData.player_id || '')
            setSelectedInjuryId(initialData.injury_id || '')

            setFormData(prev => ({
                ...prev,
                session_date: initialData.session_date?.split('T')[0] || new Date().toISOString().split('T')[0],
                session_time: initialData.session_time || '10:00',
                session_number: initialData.session_number || 1,
                microcycle: initialData.microcycle || '',
                objective: initialData.objective || '',
                work_type: initialData.work_type || 'mixed',
                phase: initialData.phase || '',
                facility: initialData.facility ? initialData.facility.split(', ').filter(Boolean) : [],
                material: initialData.material ? initialData.material.split(', ').filter(Boolean) : [],
                duration_minutes: initialData.duration_minutes || 60,
                rpe: initialData.rpe ?? null,
                intensity: initialData.intensity || 'medium',
                observations: initialData.observations || '',
                staff_id: initialData.staff_id || '',
                session_type: initialData.session_type || 'readaptation',
                photo_url: initialData.photo_url || ''
            }))

            if (initialData.exercises) {
                try {
                    const parsed = typeof initialData.exercises === 'string'
                        ? JSON.parse(initialData.exercises)
                        : initialData.exercises

                    if (Array.isArray(parsed)) {
                        setGymExercises(parsed.filter((e: Exercise) => e.type === 'gym'))
                        setFieldExercises(parsed.filter((e: Exercise) => e.type === 'field'))
                    }
                } catch (e) {
                    console.error("Error parsing exercises", e)
                }
            }
            if (initialData.photo_url) {
                setFormData(prev => ({ ...prev, photo_url: initialData.photo_url }))
            }
        }
    }, [initialData])

    // --- Fetch Club Settings for Header ---
    useEffect(() => {
        const fetchClub = async () => {
            const { data } = await supabase.from('club_settings').select('*').limit(1).maybeSingle()
            if (data) setClubSettings({ name: data.club_name, logo: data.club_logo_url })
        }
        fetchClub()
    }, [])


    const [showFacList, setShowFacList] = useState(false)
    const [showMatList, setShowMatList] = useState(false)

    // --- Gym Volume Calculation ---
    const gymVolume = useMemo(() => {
        return gymExercises.reduce((total, ex) => {
            const sets = Number(ex.sets) || 0;
            const repMatch = (String(ex.reps || '')).match(/\d+/);
            const reps = repMatch ? Number(repMatch[0]) : 0;
            const kg = Number(ex.kg) || 0;
            return total + (sets * reps * kg);
        }, 0);
    }, [gymExercises]);

    // Sync library if prop changes
    useEffect(() => {
        setLocalLibrary(libraryExercises)
    }, [libraryExercises])

    // Computed
    const selectedPlayer = players.find(p => p.id === selectedPlayerId)
    const playerInjuries = activeInjuries.filter(i => i.player_id === selectedPlayerId)
    const selectedInjury = activeInjuries.find(i => i.id === selectedInjuryId) ||
        (initialData?.injury_id && activeInjuries.find(i => i.id === initialData.injury_id)) // Fallback to initial injury even if recovered (not in active list)

    // Auto-select injury if only one (only in creation mode)
    useEffect(() => {
        if (!isEditing && playerInjuries.length === 1 && !selectedInjuryId) {
            setSelectedInjuryId(playerInjuries[0].id)
        }
    }, [selectedPlayerId, playerInjuries, isEditing, selectedInjuryId])

    // --- Fetch Historical Sessions for Metrics ---
    useEffect(() => {
        const fetchPlayerSessions = async () => {
            if (!selectedPlayerId) {
                setPlayerSessions([])
                return
            }

            const { data, error } = await supabase
                .from('sessions')
                .select('*')
                .eq('player_id', selectedPlayerId)
                .order('session_date', { ascending: false })

            if (!error && data) {
                setPlayerSessions(data)
            }
        }

        fetchPlayerSessions()
    }, [selectedPlayerId])

    // --- Load Metrics Calculation ---
    const loadMetrics = useMemo(() => {
        if (!selectedPlayerId) return { acute: 0, chronic: 0, ratio: 0 }

        const today = new Date()
        const acuteStartDate = new Date(today)
        acuteStartDate.setDate(today.getDate() - 7)

        const chronicStartDate = new Date(today)
        chronicStartDate.setDate(today.getDate() - 28)

        // Add current session (if not already saved) to calculations? 
        // Better to calculate with saved sessions + current form data
        const currentSessionLoad = (formData.rpe || 0) * formData.duration_minutes

        const acuteSessions = playerSessions.filter(s => new Date(s.session_date) >= acuteStartDate)
        const chronicSessions = playerSessions.filter(s => new Date(s.session_date) >= chronicStartDate)

        const acuteLoad = acuteSessions.reduce((sum, s) => sum + ((s.rpe || 0) * (s.duration_minutes || 0)), 0) + currentSessionLoad

        // Chronic Load is usually weekly workload average of last 4 weeks
        const totalChronicLoad = chronicSessions.reduce((sum, s) => sum + ((s.rpe || 0) * (s.duration_minutes || 0)), 0) + currentSessionLoad
        const chronicLoad = totalChronicLoad / 4

        const ratio = chronicLoad > 0 ? acuteLoad / chronicLoad : 0

        return {
            acute: Math.round(acuteLoad),
            chronic: Math.round(chronicLoad),
            ratio: parseFloat(ratio.toFixed(2))
        }
    }, [playerSessions, selectedPlayerId, formData.rpe, formData.duration_minutes])

    // --- Helpers ---
    const toggleFacility = (item: string) => {
        setFormData(prev => ({
            ...prev,
            facility: prev.facility.includes(item)
                ? prev.facility.filter(i => i !== item)
                : [...prev.facility, item]
        }))
    }

    const toggleMaterial = (item: string) => {
        setFormData(prev => ({
            ...prev,
            material: prev.material.includes(item)
                ? prev.material.filter(i => i !== item)
                : [...prev.material, item]
        }))
    }

    const addExercise = (type: 'gym' | 'field') => {
        const newEx: Exercise = {
            id: Math.random().toString(36).substring(2, 11),
            name: '',
            sets: 3,
            reps: '10',
            rest: '60s',
            type,
            kg: type === 'gym' ? '' : undefined,
            duration: type === 'field' ? '' : undefined,
            session_part: 'main_part',
            photo_url: '',
            media_url: ''
        }
        if (type === 'gym') setGymExercises([...gymExercises, newEx])
        else setFieldExercises([...fieldExercises, newEx])
    }

    const removeExercise = (type: 'gym' | 'field', index: number) => {
        if (type === 'gym') setGymExercises(gymExercises.filter((_, i) => i !== index))
        else setFieldExercises(fieldExercises.filter((_, i) => i !== index))
    }

    const updateExercise = (type: 'gym' | 'field', index: number, field: keyof Exercise, value: any) => {
        if (type === 'gym') {
            setGymExercises(prev => {
                const newExs = [...prev]
                newExs[index] = { ...newExs[index], [field]: value }
                return newExs
            })
        } else {
            setFieldExercises(prev => {
                const newExs = [...prev]
                newExs[index] = { ...newExs[index], [field]: value }
                return newExs
            })
        }
    }

    const handleDelete = async () => {
        if (!initialData?.id) return
        if (!confirm(t('sessions.delete_confirm_readapt') || '¿Estás seguro de eliminar esta sesión?')) return

        setLoading(true)
        try {
            const { error } = await supabase.from('sessions').delete().eq('id', initialData.id)
            if (error) throw error
            router.push('/sessions')
            router.refresh()
        } catch (error: any) {
            alert(error.message)
            setLoading(false)
        }
    }

    const handleDownloadPDF = async () => {
        const element = document.getElementById('session-report-print');
        if (!element) return;
        try {
            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
                onclone: (clonedDoc) => {
                    // Inject Global CSS Variable Overrides to prevent "oklch" errors
                    const style = clonedDoc.createElement('style');
                    style.innerHTML = `
                        :root {
                            --background: #ffffff !important;
                            --foreground: #000000 !important;
                            --card: #ffffff !important;
                            --card-foreground: #000000 !important;
                            --popover: #ffffff !important;
                            --popover-foreground: #000000 !important;
                            --primary: #0f172a !important;
                            --primary-foreground: #ffffff !important;
                            --secondary: #f1f5f9 !important;
                            --secondary-foreground: #0f172a !important;
                            --muted: #f1f5f9 !important;
                            --muted-foreground: #64748b !important;
                            --accent: #f1f5f9 !important;
                            --accent-foreground: #0f172a !important;
                            --destructive: #ef4444 !important;
                            --destructive-foreground: #ffffff !important;
                            --border: #e2e8f0 !important;
                            --input: #e2e8f0 !important;
                            --ring: #94a3b8 !important;
                            --radius: 0.5rem !important;
                        }
                        * {
                            color-scheme: light !important; 
                        }
                    `;
                    clonedDoc.head.appendChild(style);

                    const el = clonedDoc.getElementById('session-report-print');
                    if (el) {
                        el.style.display = 'block';
                        el.style.width = '210mm';
                        el.style.height = '297mm';
                        el.style.padding = '12mm'; // Return to standard 12mm margins as previous design
                        el.style.margin = '0';
                        el.style.overflow = 'hidden';
                    }
                }
            });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
            pdf.save(`Sesion_${formData.session_number || 1}_${selectedPlayer?.name || 'Reporte'}.pdf`);
        } catch (error) { console.error(error); }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setErrorMsg(null)

        try {
            if (!selectedPlayerId) throw new Error(t('sessions.error_no_player') || 'Selecciona un jugador')
            // Only require injury if readaptation or if user wants to select one
            // if (!selectedInjuryId) throw new Error('Selecciona una lesión') 

            // Combine exercises
            let finalExercises: Exercise[] = []
            if (formData.work_type === 'gym') finalExercises = gymExercises
            else if (formData.work_type === 'field') finalExercises = fieldExercises
            else finalExercises = [...gymExercises, ...fieldExercises]

            const payload = {
                player_id: selectedPlayerId,
                injury_id: selectedInjuryId || null,
                session_type: initialData?.session_type || 'readaptation',

                session_date: formData.session_date,
                session_time: formData.session_time,
                session_number: formData.session_number || 1,
                microcycle: formData.microcycle,

                objective: formData.objective,
                work_type: formData.work_type,
                phase: formData.phase,

                facility: formData.facility.join(', '),
                material: formData.material.join(', '),

                duration_minutes: formData.duration_minutes || 60,
                rpe: formData.rpe || 0,
                intensity: formData.intensity,
                observations: formData.observations,

                exercises: JSON.stringify(finalExercises),
                gym_volume: gymVolume,
                staff_id: formData.staff_id || null
            }

            console.log('Guardando sesión con payload:', payload)

            let error;
            if (isEditing && initialData?.id) {
                const { error: updateError } = await supabase
                    .from('sessions')
                    .update(payload)
                    .eq('id', initialData.id)
                error = updateError
            } else {
                // INSERT - Validar sesiones duplicadas
                const { data: existingSessions } = await supabase
                    .from('sessions')
                    .select('id')
                    .eq('player_id', selectedPlayerId)
                    .eq('session_date', formData.session_date)
                    .eq('session_time', formData.session_time)
                    .eq('session_type', 'readaptation')

                if (existingSessions && existingSessions.length > 0) {
                    throw new Error(`Ya existe una sesión de readaptación para este jugador el ${formData.session_date} a las ${formData.session_time}`)
                }

                const { error: insertError } = await supabase
                    .from('sessions')
                    .insert(payload)
                error = insertError
            }

            if (error) {
                console.error('Error de Supabase:', error)
                throw new Error(`Error de base de datos: ${error.message}`)
            }

            console.log('Sesión guardada exitosamente')
            router.push('/sessions')
            router.refresh()
        } catch (error: any) {
            console.error('Error completo al guardar sesión:', error)
            const errorMessage = error.message || 'Error desconocido al guardar la sesión'
            setErrorMsg(errorMessage)
            window.scrollTo({ top: 0, behavior: 'smooth' })

            // Mostrar también un alert para asegurar que el usuario vea el error
            alert(`Error al guardar: ${errorMessage}`)
        } finally {
            setLoading(false)
        }
    }



    // Phase Color Logic
    const getPhaseColor = () => {
        const p = (formData.phase || '').toLowerCase()
        if (p.includes('rehabilitacion') || p.includes('rehabilitación')) return 'bg-gradient-to-r from-red-600 to-red-500 shadow-red-900/20'
        if (p.includes('field') || p.includes('campo')) return 'bg-gradient-to-r from-yellow-500 to-yellow-400 shadow-yellow-900/20'
        if (p.includes('training') || p.includes('entrenamiento')) return 'bg-gradient-to-r from-emerald-600 to-emerald-500 shadow-emerald-900/20'
        if (p.includes('competition') || p.includes('competición')) return 'bg-gradient-to-r from-blue-700 to-blue-600 shadow-blue-900/20'
        return 'bg-gradient-to-r from-slate-700 to-slate-600' // Default neutral
    }

    // Calculate days since injury
    const daysSinceInjury = selectedInjury ? Math.floor((new Date().getTime() - new Date(selectedInjury.injury_date).getTime()) / (1000 * 3600 * 24)) : 0

    // ... helpers and state ...

    return (
        <form onSubmit={handleSubmit} className="space-y-6 animate-fade-in max-w-7xl mx-auto">
            <fieldset disabled={readOnly} className="contents">

                {/* --- ERROR MESSAGE --- */}
                {errorMsg && (
                    <div className="bg-destructive/10 text-destructive p-4 rounded-xl border border-destructive/20 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="font-bold">Error:</span> {errorMsg}
                        </div>
                        <button type="button" onClick={() => setErrorMsg(null)} className="text-sm underline hover:text-red-800">{t('common.close')}</button>
                    </div>
                )}

                {/* --- SELECTION STEP (If no player selected) --- */}
                {!selectedPlayerId && (
                    <div className="card bg-blue-900 text-white p-12 md:p-20 text-center border border-blue-800 rounded-[3rem] shadow-2xl relative overflow-hidden">
                        {/* Decorative background element */}
                        <div className="absolute top-0 right-0 p-40 bg-blue-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

                        <div className="relative">
                            <div className="w-24 h-24 bg-white/10 backdrop-blur-md rounded-[2rem] flex items-center justify-center mx-auto mb-8 border border-white/20 shadow-inner">
                                <User className="w-12 h-12 text-blue-300" />
                            </div>
                            <h2 className="text-4xl font-black mb-4 tracking-tight">{t('sessions.readapt_select_player')}</h2>
                            <p className="text-blue-200/60 mb-12 text-xl max-w-lg mx-auto">{t('sessions.readapt_select_subtitle')}</p>

                            <div className="max-w-lg mx-auto relative group">
                                <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 text-blue-400 pointer-events-none group-hover:text-white transition-colors z-10" />
                                <select
                                    className="w-full text-2xl py-6 pl-10 pr-16 text-white bg-blue-800/40 border border-blue-700/50 rounded-[2rem] appearance-none focus:ring-4 focus:ring-blue-500/20 focus:border-blue-400 transition-all cursor-pointer shadow-xl backdrop-blur-sm font-bold hover:bg-blue-800/60"
                                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                                    defaultValue=""
                                >
                                    <option value="" disabled className="text-foreground dark:bg-zinc-900">-- {t('sessions.choose_player')} --</option>
                                    {players.map(p => (
                                        <option key={p.id} value={p.id} className="text-foreground dark:bg-zinc-900">{p.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>
                )}

                {selectedPlayerId && (
                    <>
                        {/* --- TOP HEADER CARD --- */}
                        <div className={`rounded-3xl shadow-lg text-white overflow-hidden relative ${getPhaseColor()}`}>
                            <div className="absolute inset-0 bg-black/10"></div> {/* Overlay */}
                            <div className="relative p-6 flex flex-col md:flex-row items-center gap-6 justify-between">

                                {/* --- PLAYER INFO --- */}
                                {!readOnly && (
                                    <div className="flex items-center gap-4">
                                        <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-white/20 backdrop-blur border-2 border-white/50 overflow-hidden shadow-inner shrink-0 text-white">
                                            {selectedPlayer?.photo_url ? (
                                                <Image src={selectedPlayer.photo_url} alt={selectedPlayer.name} width={80} height={80} className="object-cover w-full h-full" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-xl font-bold">
                                                    {selectedPlayer?.name?.charAt(0)}
                                                </div>
                                            )}
                                        </div>
                                        <div className="text-left">
                                            <p className="text-white/80 font-bold text-xs md:text-sm uppercase tracking-wider">#{selectedPlayer?.number || '-'}</p>
                                            <h2 className="text-xl md:text-3xl font-bold leading-none">{selectedPlayer?.name}</h2>
                                        </div>
                                    </div>
                                )}

                                {/* CENTER: Injury Info (Selector if multiple, or Display) */}
                                <div className="flex-1 text-center bg-white/10 rounded-xl p-4 backdrop-blur-sm border border-white/10 mx-4 max-w-xl relative">
                                    {!formData.rpe && (
                                        <div className="absolute -top-1 -right-1 bg-red-600 p-1.5 rounded-full shadow-lg border-2 border-white animate-pulse">
                                            <Bell className="w-4 h-4 text-white" />
                                        </div>
                                    )}
                                    {playerInjuries.length > 0 ? (
                                        <div className="space-y-1">
                                            {/* If multiple injuries, allow switch? For now simple display of selected */}
                                            <select
                                                value={selectedInjuryId}
                                                onChange={(e) => setSelectedInjuryId(e.target.value)}
                                                className="bg-transparent border-none text-white font-bold text-xl text-center focus:ring-0 cursor-pointer w-full"
                                            >
                                                {playerInjuries.map(i => (
                                                    <option key={i.id} value={i.id} className="text-foreground dark:bg-zinc-900">
                                                        {i.diagnosis}
                                                    </option>
                                                ))}
                                            </select>
                                            <p className="text-white/70 text-sm">
                                                {selectedInjury ? new Date(selectedInjury.injury_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Selecciona lesión'}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="text-white/60 italic">Este jugador no tiene lesiones activas.</div>
                                    )}
                                </div>

                                {/* RIGHT: Days counter */}
                                <div className="text-center min-w-[100px]">
                                    <div className="text-4xl font-bold mb-0 leading-none">{daysSinceInjury}</div>
                                    <div className="text-[10px] uppercase tracking-widest opacity-80">{t('sessions.days_out')}</div>
                                </div>
                            </div>

                            {/* PHASE Footer Strip */}
                            <div className="bg-black/20 px-6 py-2 flex justify-between items-center text-sm font-medium text-white/90">
                                <span>{t('sessions.readapt_current_phase')}: {formData.phase || t('sessions.phase_undefined')}</span>
                                {/* Can add update phase button or display logic */}
                            </div>
                        </div>


                        {/* --- GRID ROW 1: INFO & OPTIONS --- */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">

                            {/* TARJETA 1: Detalles de Sesión (lg:col-span-3) */}
                            <div className="lg:col-span-3 card bg-slate-100 dark:bg-zinc-900 text-foreground p-5 flex flex-col gap-3 border border-slate-200 dark:border-zinc-800 rounded-[2rem] shadow-xl h-full">
                                <div className="flex items-center justify-between mb-1">
                                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">{t('session_form.general_data')}</label>
                                    <Calendar className="w-3.5 h-3.5 text-primary opacity-50" />
                                </div>

                                <div className="grid grid-cols-1 gap-3">
                                    <input type="date" value={formData.session_date} onChange={e => setFormData({ ...formData, session_date: e.target.value })} className="input w-full bg-input/50 border-transparent hover:border-border focus:border-primary rounded-xl transition-all text-xs font-medium py-1.5 h-9 px-3" />

                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="relative">
                                            <Clock className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted-foreground" />
                                            <input type="time" value={formData.session_time} onChange={e => setFormData({ ...formData, session_time: e.target.value })} className="input text-xs w-full bg-input/50 border-transparent hover:border-border focus:border-primary h-9 pl-8 pr-2 rounded-xl" />
                                        </div>
                                        <div className="relative">
                                            <Activity className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted-foreground" />
                                            <input type="number" value={formData.duration_minutes} onChange={e => setFormData({ ...formData, duration_minutes: parseInt(e.target.value) || 0 })} className="input text-xs w-full bg-input/50 border-transparent hover:border-border focus:border-primary h-9 pl-8 pr-2 rounded-xl font-bold" placeholder="Min" />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <input type="text" value={formData.microcycle} onChange={e => setFormData({ ...formData, microcycle: e.target.value })} className="input text-xs w-full bg-input/50 border-transparent h-9 px-3 rounded-xl" placeholder="Micro" />
                                        <input type="number" value={formData.session_number} onChange={e => setFormData({ ...formData, session_number: parseInt(e.target.value) || 0 })} className="input text-xs w-full bg-input/50 border-transparent h-9 px-3 rounded-xl text-center font-bold" placeholder="Sesión Nº" title="Número de Sesión" />
                                    </div>
                                </div>

                                <div className="mt-auto pt-2 border-t border-black/5 dark:border-white/5 space-y-3">
                                    <div>
                                        <label className="text-[9px] text-muted-foreground block mb-1 uppercase font-bold tracking-wider">{t('session_form.responsible')}</label>
                                        <select
                                            value={formData.staff_id}
                                            onChange={e => setFormData({ ...formData, staff_id: e.target.value })}
                                            className="input text-xs w-full bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-foreground h-9 px-2 rounded-xl font-bold"
                                        >
                                            <option value="">{t('session_form.select')}...</option>
                                            {staff.map(s => (
                                                <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                                            ))}
                                        </select>
                                    </div>


                                </div>
                            </div>

                            {/* TARJETA 2: Objetivo (lg:col-span-3 - REDUCIDO) */}
                            <div className="lg:col-span-3 card bg-slate-100 dark:bg-zinc-900 p-5 border border-slate-200 dark:border-zinc-800 rounded-[2rem] shadow-xl h-full flex flex-col">
                                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-3 block">{t('session_form.objectives_phase')}</label>

                                <div className="space-y-3 flex-1 flex flex-col">
                                    <textarea
                                        value={formData.objective}
                                        onChange={e => setFormData({ ...formData, objective: e.target.value })}
                                        className="w-full bg-input/50 border-transparent hover:border-border focus:border-primary rounded-xl p-3 text-xs leading-snug min-h-[80px] overflow-y-auto custom-scrollbar"
                                        placeholder={t('session_form.session_objective')}
                                    />
                                    <textarea
                                        value={formData.observations}
                                        onChange={e => setFormData({ ...formData, observations: e.target.value })}
                                        className="w-full bg-input/50 border-transparent hover:border-border focus:border-primary rounded-xl p-3 text-xs leading-snug flex-1 min-h-[80px] overflow-y-auto custom-scrollbar"
                                        placeholder="Observaciones de la sesión..."
                                    />
                                </div>

                                <div className="space-y-2 mt-3">
                                    <select value={formData.work_type} onChange={e => setFormData({ ...formData, work_type: e.target.value })} className="input w-full bg-white dark:bg-zinc-800 border-slate-200 h-8 text-[11px] font-medium rounded-lg">
                                        <option value="gym">{t('session_form.work_gym')}</option>
                                        <option value="field">{t('session_form.work_field')}</option>
                                        <option value="mixed">{t('session_form.work_mixed')}</option>
                                    </select>
                                    <select value={formData.phase} onChange={e => setFormData({ ...formData, phase: e.target.value })} className="input w-full bg-white dark:bg-zinc-800 border-slate-200 h-8 text-[11px] font-medium rounded-lg">
                                        <option value="">{t('session_form.phase_select')}</option>
                                        <option value="Rehabilitacion">{t('session_form.phase_rehabilitation')}</option>
                                        <option value="On field Recovery">{t('session_form.phase_field_recovery')}</option>
                                        <option value="Return to training">{t('session_form.phase_return_training')}</option>
                                        <option value="Return to Competition">{t('session_form.phase_return_competition')}</option>
                                    </select>
                                </div>
                            </div>

                            {/* TARJETA 3: Recursos (lg:col-span-3 - REDISEÑADO) */}
                            <div className="lg:col-span-3 space-y-4 flex flex-col">
                                <div className="card bg-slate-100 dark:bg-zinc-900 overflow-hidden flex flex-col border border-slate-200 dark:border-zinc-800 rounded-[2rem] shadow-xl h-fit">
                                    <div className="bg-slate-200/50 dark:bg-zinc-800/50 p-3 border-b border-border/50 font-bold text-foreground text-[10px] flex items-center justify-between uppercase tracking-wider">
                                        <div className="flex items-center gap-2">
                                            <Box className="w-3 h-3 text-primary" /> {t('session_form.resources_title')}
                                        </div>
                                        {formData.facility.length + formData.material.length > 0 && (
                                            <span className="bg-primary text-white text-[8px] px-1.5 py-0.5 rounded-full font-black">
                                                {formData.facility.length + formData.material.length}
                                            </span>
                                        )}
                                    </div>
                                    <div className="p-4 space-y-4">
                                        {/* Instalación */}
                                        <div>
                                            <button
                                                type="button"
                                                onClick={() => setShowFacList(!showFacList)}
                                                className="w-full flex items-center justify-between text-[8px] uppercase font-black text-muted-foreground mb-2 group"
                                            >
                                                <span>{t('session_form.facility_label')}</span>
                                                {showFacList ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
                                            </button>

                                            {showFacList ? (
                                                <div className="max-h-32 overflow-y-auto custom-scrollbar space-y-1.5 p-1 bg-white/50 dark:bg-zinc-800/50 rounded-xl border border-black/5 dark:border-white/5">
                                                    {FACILITIES.map(fac => (
                                                        <label key={fac} className="flex items-center gap-2 cursor-pointer p-1 hover:bg-primary/5 rounded-lg transition-colors">
                                                            <input type="checkbox" className="hidden" checked={formData.facility.includes(fac)} onChange={() => toggleFacility(fac)} />
                                                            <div className={`w-3 h-3 rounded flex items-center justify-center transition-colors border ${formData.facility.includes(fac) ? 'bg-primary border-primary text-white' : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800'}`}>
                                                                {formData.facility.includes(fac) && <Check className="w-2 h-2" />}
                                                            </div>
                                                            <span className={`text-[10px] truncate ${formData.facility.includes(fac) ? 'font-bold text-primary' : 'text-muted-foreground'}`}>{fac}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="flex flex-wrap gap-1">
                                                    {formData.facility.length > 0 ? formData.facility.map(fac => (
                                                        <span key={fac} className="text-[9px] bg-primary/10 text-primary px-2 py-0.5 rounded-lg font-bold border border-primary/10">{fac}</span>
                                                    )) : <span className="text-[9px] text-muted-foreground italic opacity-50">{t('session_form.facility_select')}</span>}
                                                </div>
                                            )}
                                        </div>

                                        {/* Material */}
                                        <div>
                                            <button
                                                type="button"
                                                onClick={() => setShowMatList(!showMatList)}
                                                className="w-full flex items-center justify-between text-[8px] uppercase font-black text-muted-foreground mb-2 group"
                                            >
                                                <span>{t('session_form.material_label')}</span>
                                                {showMatList ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
                                            </button>

                                            {showMatList ? (
                                                <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-1.5 p-1 bg-white/50 dark:bg-zinc-800/50 rounded-xl border border-black/5 dark:border-white/5">
                                                    {MATERIALS.map(mat => (
                                                        <label key={mat} className="flex items-center gap-2 cursor-pointer p-1 hover:bg-orange-500/5 rounded-lg transition-colors">
                                                            <input type="checkbox" className="hidden" checked={formData.material.includes(mat)} onChange={() => toggleMaterial(mat)} />
                                                            <div className={`w-3 h-3 rounded flex items-center justify-center transition-colors border ${formData.material.includes(mat) ? 'bg-orange-500 border-orange-500 text-white' : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800'}`}>
                                                                {formData.material.includes(mat) && <Check className="w-2 h-2" />}
                                                            </div>
                                                            <span className={`text-[10px] truncate ${formData.material.includes(mat) ? 'font-bold text-orange-600' : 'text-muted-foreground'}`}>{mat}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="flex flex-wrap gap-1">
                                                    {formData.material.length > 0 ? formData.material.map(mat => (
                                                        <span key={mat} className="text-[9px] bg-orange-500/10 text-orange-600 px-2 py-0.5 rounded-lg font-bold border border-orange-500/10">{mat}</span>
                                                    )) : <span className="text-[9px] text-muted-foreground italic opacity-50">Sin material registrado</span>}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* TARJETA INFERIOR: Volumen de Carga (Gimnasio) */}
                                {gymExercises.length > 0 && (
                                    <div className="card bg-gradient-to-br from-indigo-600 to-indigo-700 p-5 border-none rounded-[2rem] shadow-xl text-white relative overflow-hidden group">
                                        <div className="absolute top-0 right-0 p-12 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none group-hover:scale-125 transition-transform duration-500"></div>
                                        <div className="relative z-10 flex flex-col h-full justify-between">
                                            <div className="flex items-center gap-2 mb-4">
                                                <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center border border-white/30">
                                                    <Weight className="w-4 h-4 text-white" />
                                                </div>
                                                <div>
                                                    <h4 className="text-[10px] font-black uppercase tracking-widest opacity-80">Volumen Readaptación</h4>
                                                    <p className="text-[8px] opacity-60 italic">Esfuerzo mecánico total</p>
                                                </div>
                                            </div>
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-4xl font-black">{gymVolume.toLocaleString()}</span>
                                                <span className="text-xs font-bold opacity-60 uppercase tracking-widest">kg</span>
                                            </div>
                                            <div className="mt-4 pt-4 border-t border-white/10 flex justify-between items-center text-[9px] font-bold uppercase tracking-widest opacity-80">
                                                <span>{gymExercises.length} Ejercicios</span>
                                                <span>V = Σ (sets * reps * kg)</span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* TARJETA 4: Métricas de Carga (lg:col-span-3 - NUEVA) */}
                            <div className="lg:col-span-3 card bg-slate-100 dark:bg-zinc-900 p-5 border border-slate-200 dark:border-zinc-800 rounded-[2rem] shadow-xl h-full flex flex-col relative overflow-hidden group">
                                {/* ... (contenido existente de tarjeta 4) ... */}
                                {!formData.rpe && (
                                    <div className="absolute top-4 right-4 animate-bounce">
                                        <div className="relative">
                                            <Bell className="w-5 h-5 text-red-500 fill-red-500/10" />
                                            <div className="absolute top-0 right-0 w-2 h-2 bg-red-600 rounded-full border-2 border-white dark:border-zinc-900"></div>
                                        </div>
                                    </div>
                                )}

                                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-4 block">Carga y Rendimiento</label>

                                <div className="flex-1 space-y-4">
                                    {/* RPE Manual / Semaforo */}
                                    <div className="bg-white dark:bg-zinc-800 p-3 rounded-2xl border border-slate-100 dark:border-zinc-700 shadow-sm">
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="text-[10px] font-bold text-muted-foreground">RPE Percibido</span>
                                            <div className={`
                                            px-2 py-0.5 rounded-full text-[10px] font-black
                                            ${!formData.rpe ? 'bg-slate-100 text-slate-400' :
                                                    formData.rpe <= 3 ? 'bg-green-100 text-green-700' :
                                                        formData.rpe <= 6 ? 'bg-yellow-100 text-yellow-700' :
                                                            'bg-red-100 text-red-700'}
                                        `}>
                                                {!formData.rpe ? 'PENDIENTE' : `${formData.rpe}/10`}
                                            </div>
                                        </div>
                                        <input
                                            type="range" min="0" max="10" step="1"
                                            value={formData.rpe || 0}
                                            onChange={e => setFormData({ ...formData, rpe: parseInt(e.target.value) })}
                                            className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-primary ${!formData.rpe ? 'opacity-50' : ''}`}
                                        />
                                    </div>

                                    {/* Métricas Calculadas */}
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="bg-white dark:bg-zinc-800 p-3 rounded-2xl border border-slate-100 dark:border-zinc-700 shadow-sm text-center">
                                            <div className="text-[8px] font-bold text-muted-foreground uppercase mb-1">Carga Sesión</div>
                                            <div className="text-lg font-black text-foreground">
                                                {(formData.rpe || 0) * formData.duration_minutes}
                                                <span className="text-[9px] text-muted-foreground ml-1">ua</span>
                                            </div>
                                        </div>
                                        <div className={`
                                        bg-white dark:bg-zinc-800 p-3 rounded-2xl border shadow-sm text-center transition-colors
                                        ${loadMetrics.ratio > 1.3 ? 'border-red-200' : loadMetrics.ratio < 0.8 ? 'border-blue-200' : 'border-green-200'}
                                    `}>
                                            <div className="text-[8px] font-bold text-muted-foreground uppercase mb-1">Ratio A/C</div>
                                            <div className="flex items-center justify-center gap-1">
                                                <TrendingUp className={`w-3 h-3 ${loadMetrics.ratio > 1.3 ? 'text-red-500' : 'text-green-500'}`} />
                                                <span className="text-lg font-black text-foreground">{loadMetrics.ratio}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <p className="text-[8px] text-muted-foreground mt-3 italic text-center">
                                    {loadMetrics.ratio > 1.3 ? '⚠️ Riesgo de lesión elevado' : '✅ Carga óptima de trabajo'}
                                </p>
                            </div>

                            {/* --- GPS FULL WIDTH CARD (REDESIGNED) --- */}
                            {externalLoad && (
                                <div className="lg:col-span-12 card bg-slate-900 text-white p-8 border border-slate-800 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                                    {/* Ambient Background Blobs */}
                                    <div className="absolute top-0 right-0 p-40 bg-blue-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
                                    <div className="absolute bottom-0 left-0 p-32 bg-purple-500/5 rounded-full blur-3xl -ml-16 -mb-16 pointer-events-none"></div>

                                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 relative gap-4">
                                        <div className="flex items-center gap-4">
                                            <div className="p-3 bg-blue-500/20 rounded-2xl backdrop-blur-md border border-blue-400/20 shadow-lg">
                                                <Activity className="w-6 h-6 text-blue-400" />
                                            </div>
                                            <div>
                                                <h3 className="font-black text-2xl tracking-tight leading-none">Rendimiento Externo (GPS)</h3>
                                                <p className="text-slate-400 text-xs mt-1 font-medium italic">Sincronización automática de carga externa</p>
                                            </div>
                                        </div>
                                        <div className="flex bg-slate-800/50 backdrop-blur-sm rounded-2xl p-4 border border-slate-700/50 items-center gap-4">
                                            <div className="text-right">
                                                <p className="text-[10px] uppercase font-black text-blue-400 tracking-widest mb-1">Volumen Total</p>
                                                <div className="text-3xl font-black">{externalLoad.total_distance} <span className="text-sm font-medium text-slate-500">m</span></div>
                                            </div>
                                            <div className="w-px h-10 bg-slate-700"></div>
                                            <div className="text-right">
                                                <p className="text-[10px] uppercase font-black text-purple-400 tracking-widest mb-1">Player Load</p>
                                                <div className="text-3xl font-black">{externalLoad.player_load} <span className="text-sm font-medium text-slate-500">ua</span></div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">

                                        {/* BLOQUE 1: INTENSIDAD Y VELOCIDAD */}
                                        <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm space-y-4">
                                            <div className="flex items-center gap-2 mb-2">
                                                <Zap className="w-4 h-4 text-yellow-400" />
                                                <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Intensidad & Velocidad</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-1">
                                                    <p className="text-[9px] font-bold text-slate-500 uppercase">Distancia/min</p>
                                                    <p className="text-xl font-bold">{externalLoad.total_distance_min} <span className="text-xs text-slate-500">m/min</span></p>
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-[9px] font-bold text-slate-500 uppercase">V. Máxima</p>
                                                    <p className="text-xl font-bold text-yellow-50">{externalLoad.max_speed} <span className="text-xs text-slate-500">km/h</span></p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* BLOQUE 2: ALTA INTENSIDAD (HSR) */}
                                        <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm flex flex-col justify-between">
                                            <div className="flex items-center gap-2 mb-3">
                                                <Flame className="w-4 h-4 text-orange-500" />
                                                <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">High Speed Running</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-y-4 gap-x-2">
                                                <div className="col-span-2 flex items-end justify-between border-b border-slate-700/50 pb-2 mb-1">
                                                    <span className="text-[11px] font-black text-orange-200 uppercase">SAI (Total HSR)</span>
                                                    <span className="text-xl font-black text-orange-500">{externalLoad.hsr_total}<span className="text-[10px] ml-1 text-slate-500">m</span></span>
                                                </div>
                                                <div className="text-center bg-slate-900/40 rounded-xl py-2">
                                                    <p className="text-[8px] font-bold text-slate-500">HSR 21-24</p>
                                                    <p className="text-sm font-bold">{externalLoad.hsr_21_24}<span className="text-[8px] ml-0.5 text-slate-600">m</span></p>
                                                </div>
                                                <div className="text-center bg-slate-900/40 rounded-xl py-2">
                                                    <p className="text-[8px] font-bold text-slate-500">HSR 24-28</p>
                                                    <p className="text-sm font-bold">{externalLoad.hsr_24_28}<span className="text-[8px] ml-0.5 text-slate-600">m</span></p>
                                                </div>
                                                <div className="text-center bg-slate-900/40 rounded-xl py-2">
                                                    <p className="text-[8px] font-bold text-slate-500">HSR +28</p>
                                                    <p className="text-sm font-bold text-white">{externalLoad.hsr_plus_28}<span className="text-[8px] ml-0.5 text-slate-600">m</span></p>
                                                </div>
                                                <div className="text-center bg-orange-500/10 rounded-xl py-2 border border-orange-500/20">
                                                    <p className="text-[8px] font-bold text-orange-400">HSR Efforts</p>
                                                    <p className="text-sm font-bold text-orange-200">{externalLoad.hsr_efforts}</p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* BLOQUE 3: NEUROMUSCULAR */}
                                        <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm space-y-4">
                                            <div className="flex items-center gap-2 mb-2">
                                                <Target className="w-4 h-4 text-purple-400" />
                                                <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Neuromuscular</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                    <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Acc +3</p>
                                                    <p className="text-xl font-bold">{externalLoad.accelerations}</p>
                                                </div>
                                                <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                    <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Dcc +3</p>
                                                    <p className="text-xl font-bold">{externalLoad.decelerations}</p>
                                                </div>
                                                <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                    <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Explosivos</p>
                                                    <p className="text-xl font-bold text-purple-300">{externalLoad.explosive_efforts}</p>
                                                </div>
                                                <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                    <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">HMLD</p>
                                                    <p className="text-lg font-bold">{externalLoad.hmld}<span className="text-[9px] ml-1 text-slate-500">m</span></p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* BLOQUE 4: CARDIO & BIOMECÁNICA */}
                                        <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm flex flex-col justify-between">
                                            <div>
                                                <div className="flex items-center gap-2 mb-4">
                                                    <Heart className="w-4 h-4 text-red-500" />
                                                    <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Salud & Biomecánica</span>
                                                </div>
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between">
                                                        <div>
                                                            <p className="text-[9px] font-bold text-slate-500 uppercase">F.C. Máxima</p>
                                                            <p className="text-2xl font-black text-red-50">{externalLoad.hr_max} <span className="text-xs font-medium text-slate-500">bpm</span></p>
                                                        </div>
                                                        <div className="bg-red-500/10 px-3 py-1 rounded-full border border-red-500/20">
                                                            <span className="text-red-400 font-black text-sm">{externalLoad.hr_max_percent}%</span>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-700/50">
                                                        <div>
                                                            <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Red Zone</p>
                                                            <p className="text-lg font-bold">{externalLoad.red_zone} <span className="text-xs text-slate-500">min</span></p>
                                                        </div>
                                                        <div>
                                                            <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Imbalance</p>
                                                            <p className={`text-lg font-bold ${externalLoad.running_imbalance > 5 ? 'text-red-400' : 'text-green-400'}`}>
                                                                {externalLoad.running_imbalance}%
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>


                        {/* --- EXERCISES SECTION --- */}
                        <div className="space-y-6">
                            {(formData.work_type === 'gym' || formData.work_type === 'mixed') && (
                                <div className="card border-l-4 border-blue-500 bg-card border border-border/50 rounded-3xl shadow-sm animate-fade-in">
                                    <div className="p-4 border-b border-border/50 flex justify-between items-center bg-blue-500/5">
                                        <h4 className="font-bold text-blue-600 flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600"><Dumbbell className="w-4 h-4" /></div>
                                            TRABAJO DE GIMNASIO
                                        </h4>
                                        <button type="button" onClick={() => addExercise('gym')} className="btn btn-sm bg-blue-50 text-blue-600 hover:bg-blue-100 border-none rounded-xl px-3">
                                            <Plus className="h-4 w-4 mr-1" /> Añadir
                                        </button>
                                    </div>
                                    <div className="p-4 space-y-3">
                                        {gymExercises.map((ex, idx) => (
                                            <div key={ex.id} className="grid grid-cols-12 gap-2 items-center bg-muted/50 p-3 rounded-lg border border-border">
                                                {/* Parte Sesion */}
                                                <div className="col-span-12 lg:col-span-2">
                                                    <select
                                                        value={ex.session_part || ''}
                                                        onChange={e => updateExercise('gym', idx, 'session_part', e.target.value)}
                                                        className="input h-8 text-[10px] font-bold w-full bg-white dark:bg-zinc-800 border-border text-foreground px-1"
                                                    >
                                                        <option value="">Parte...</option>
                                                        {SESSION_PARTS.map(p => <option key={p} value={p}>{p}</option>)}
                                                    </select>
                                                </div>

                                                <div className="col-span-12 lg:col-span-5">
                                                    <ExerciseInput
                                                        value={ex.name}
                                                        onChange={(val: string) => updateExercise('gym', idx, 'name', val)}
                                                        placeholder="Nombre del ejercicio"
                                                        library={localLibrary}
                                                        onAddNew={() => setIsNewExerciseModalOpen(true)}
                                                        photoUrl={ex.photo_url}
                                                        mediaUrl={ex.media_url}
                                                        onSelect={(selected: any) => {
                                                            updateExercise('gym', idx, 'name', selected.name)
                                                            if (selected.photo_url) updateExercise('gym', idx, 'photo_url', selected.photo_url)
                                                            if (selected.media_url) updateExercise('gym', idx, 'media_url', selected.media_url)
                                                        }}
                                                    />
                                                </div>
                                                <div className="col-span-3 lg:col-span-1"><input type="number" className="input h-8 text-xs bg-white dark:bg-zinc-800 border-border text-foreground px-1 text-center" placeholder="Series" value={ex.sets} onChange={(e) => updateExercise('gym', idx, 'sets', e.target.value)} /></div>
                                                <div className="col-span-3 lg:col-span-1"><input type="text" className="input h-8 text-xs bg-white dark:bg-zinc-800 border-border text-foreground px-1 text-center" placeholder="Reps" value={ex.reps} onChange={(e) => updateExercise('gym', idx, 'reps', e.target.value)} /></div>
                                                <div className="col-span-3 lg:col-span-1"><input type="text" className="input h-8 text-xs bg-white dark:bg-zinc-800 border-border text-foreground px-1 text-center" placeholder="Kg" value={ex.kg} onChange={(e) => updateExercise('gym', idx, 'kg', e.target.value)} /></div>
                                                <div className="col-span-2 lg:col-span-1"><input type="text" className="input h-8 text-xs bg-white dark:bg-zinc-800 border-border text-foreground px-1 text-center" placeholder="Rec." value={ex.rest} onChange={(e) => updateExercise('gym', idx, 'rest', e.target.value)} /></div>
                                                <div className="col-span-1 flex justify-end"><button type="button" onClick={() => removeExercise('gym', idx)} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button></div>
                                            </div>
                                        ))}
                                        {gymExercises.length === 0 && <p className="text-sm text-muted-foreground italic text-center py-4">Sin ejercicios de gimnasio</p>}
                                    </div>
                                </div>
                            )}

                            {(formData.work_type === 'field' || formData.work_type === 'mixed') && (
                                <div className="card border-l-4 border-green-500 bg-card border border-border/50 rounded-3xl shadow-sm animate-fade-in">
                                    <div className="p-4 border-b border-border/50 flex justify-between items-center bg-green-500/5">
                                        <h4 className="font-bold text-green-600 flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center text-green-600"><Tractor className="w-4 h-4" /></div>
                                            TRABAJO DE CAMPO
                                        </h4>
                                        <button type="button" onClick={() => addExercise('field')} className="btn btn-sm bg-green-50 text-green-600 hover:bg-green-100 border-none rounded-xl px-3">
                                            <Plus className="h-4 w-4 mr-1" /> Añadir
                                        </button>
                                    </div>
                                    <div className="p-4 space-y-3">
                                        {fieldExercises.map((ex, idx) => (
                                            <div key={ex.id} className="grid grid-cols-12 gap-2 items-center bg-muted/50 p-3 rounded-lg border border-border">
                                                {/* Parte Sesion */}
                                                <div className="col-span-12 lg:col-span-2">
                                                    <select
                                                        value={ex.session_part || ''}
                                                        onChange={e => updateExercise('field', idx, 'session_part', e.target.value)}
                                                        className="input h-8 text-[10px] font-bold w-full bg-white dark:bg-zinc-800 border-border text-foreground px-1"
                                                    >
                                                        <option value="">Parte...</option>
                                                        {SESSION_PARTS.map(p => <option key={p} value={p}>{p}</option>)}
                                                    </select>
                                                </div>

                                                <div className="col-span-12 lg:col-span-5">
                                                    <ExerciseInput
                                                        value={ex.name}
                                                        onChange={(val: string) => updateExercise('field', idx, 'name', val)}
                                                        placeholder="Nombre del ejercicio"
                                                        library={localLibrary}
                                                        onAddNew={() => setIsNewExerciseModalOpen(true)}
                                                        photoUrl={ex.photo_url}
                                                        mediaUrl={ex.media_url}
                                                        onSelect={(selected: any) => {
                                                            updateExercise('field', idx, 'name', selected.name)
                                                            if (selected.photo_url) updateExercise('field', idx, 'photo_url', selected.photo_url)
                                                            if (selected.media_url) updateExercise('field', idx, 'media_url', selected.media_url)
                                                        }}
                                                    />
                                                </div>
                                                <div className="col-span-3 lg:col-span-1"><input type="number" className="input h-8 text-xs bg-white dark:bg-zinc-800 border-border text-foreground px-1 text-center" placeholder="Series" value={ex.sets} onChange={(e) => updateExercise('field', idx, 'sets', e.target.value)} /></div>
                                                <div className="col-span-3 lg:col-span-1"><input type="text" className="input h-8 text-xs bg-white dark:bg-zinc-800 border-border text-foreground px-1 text-center" placeholder="Dist/Reps" value={ex.reps} onChange={(e) => updateExercise('field', idx, 'reps', e.target.value)} /></div>
                                                <div className="col-span-3 lg:col-span-1"><input type="text" className="input h-8 text-xs bg-white dark:bg-zinc-800 border-border text-foreground px-1 text-center" placeholder="Duración" value={ex.duration} onChange={(e) => updateExercise('field', idx, 'duration', e.target.value)} /></div>
                                                <div className="col-span-2 lg:col-span-1"><input type="text" className="input h-8 text-xs bg-white dark:bg-zinc-800 border-border text-foreground px-1 text-center" placeholder="Rec." value={ex.rest} onChange={(e) => updateExercise('field', idx, 'rest', e.target.value)} /></div>
                                                <div className="col-span-1 flex justify-end"><button type="button" onClick={() => removeExercise('field', idx)} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button></div>
                                            </div>
                                        ))}
                                        {fieldExercises.length === 0 && <p className="text-sm text-muted-foreground italic text-center py-4">Sin ejercicios de campo</p>}
                                    </div>
                                </div>
                            )}
                        </div>




                        {/* --- ACTION BUTTONS --- */}
                        <div className="flex flex-col md:flex-row items-center justify-end gap-4 pt-12 border-t border-border mt-12 pb-24">
                            {/* Delete Button */}
                            {!readOnly && isEditing && initialData?.id && (
                                <button
                                    type="button"
                                    onClick={handleDelete}
                                    disabled={loading}
                                    className="w-full md:w-auto flex items-center justify-center gap-3 bg-red-600 hover:bg-red-700 text-white px-8 py-5 h-16 rounded-2xl transition-all shadow-xl font-black text-lg group hover:scale-[1.05] active:scale-95"
                                >
                                    <Trash2 className="w-6 h-6 group-hover:rotate-12 transition-transform" />
                                    <span>ELIMINAR SESIÓN</span>
                                </button>
                            )}

                            {/* Preview Button */}
                            <button
                                type="button"
                                onClick={() => setShowReportPreview(true)}
                                className="w-full md:w-auto flex items-center justify-center gap-3 bg-slate-100 hover:bg-slate-200 text-slate-700 px-8 py-5 h-16 rounded-2xl transition-all border border-slate-200 font-black text-lg group hover:scale-[1.05] active:scale-95"
                            >
                                <FileText className="w-6 h-6 text-blue-500" />
                                <span>VISTA PREVIA</span>
                            </button>

                            {/* Submit Button */}
                            {!readOnly && (
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full md:w-auto flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-8 py-5 h-16 rounded-2xl transition-all shadow-[0_20px_50px_rgba(37,99,235,0.4)] font-black text-lg group hover:scale-[1.05] active:scale-95"
                                >
                                    {loading ? (
                                        <>
                                            <Activity className="w-6 h-6 animate-spin" />
                                            <span>GUARDANDO...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Check className="w-6 h-6 group-hover:scale-110 transition-transform" />
                                            <span>{isEditing ? 'GUARDAR CAMBIOS' : 'GUARDAR SESIÓN'}</span>
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </>
                )}

                {/* --- PDF REPORT PREVIEW MODAL --- */}
                {showReportPreview && (
                    <div className="fixed inset-0 z-[150] flex flex-col bg-slate-900/90 backdrop-blur-md animate-fade-in p-4 md:p-8">
                        {/* Toolbar */}
                        <div className="max-w-4xl mx-auto w-full flex justify-between items-center mb-6 bg-white/10 p-4 rounded-3xl backdrop-blur-xl border border-white/10 shadow-2xl">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-primary/20 text-primary rounded-2xl">
                                    <FileText className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="text-white font-bold">Vista Previa del Informe</h3>
                                    <p className="text-white/50 text-xs uppercase tracking-widest font-bold">Formato A4 Profesional</p>
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowReportPreview(false)}
                                    className="px-6 py-3 bg-white/5 hover:bg-white/10 text-white rounded-2xl transition-all text-sm font-bold border border-white/10"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="flex items-center gap-2 px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl transition-all text-sm font-bold shadow-lg shadow-blue-900/40"
                                >
                                    <Printer className="w-4 h-4" />
                                    Imprimir
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDownloadPDF}
                                    className="flex items-center gap-2 px-8 py-3 bg-slate-800 hover:bg-slate-900 text-white rounded-2xl transition-all text-sm font-bold shadow-lg shadow-black/20"
                                >
                                    <FileText className="w-4 h-4" />
                                    Descargar PDF
                                </button>
                            </div>
                        </div>

                        {/* Report Content Wrapper */}
                        <div className="flex-1 overflow-y-auto custom-scrollbar flex justify-center pb-12">
                            <div className="shadow-[0_0_100px_rgba(0,0,0,0.5)]">
                                <SessionReport
                                    type="readaptation"
                                    session={formData}
                                    player={selectedPlayer}
                                    injury={selectedInjury}
                                    staff={staff.find(s => s.id === formData.staff_id)}
                                    externalLoad={externalLoad}
                                    gymExercises={gymExercises}
                                    fieldExercises={fieldExercises}
                                    library={localLibrary}
                                    clubSettings={clubSettings}
                                />
                            </div>
                        </div>

                    </div>
                )}
            </fieldset>

            <NewExerciseModal
                isOpen={isNewExerciseModalOpen}
                onClose={() => setIsNewExerciseModalOpen(false)}
                onSave={(newEx: any) => {
                    setLocalLibrary([...localLibrary, newEx])
                }}
            />
        </form >
    )
}

// --- Quick Exercise Modal ---
// --- Quick Exercise Modal ---
function NewExerciseModal({ isOpen, onClose, onSave }: any) {
    const { t } = useI18n()
    const [name, setName] = useState('')
    const [type, setType] = useState('Movilidad')
    // Additional fields
    const [mediaUrl, setMediaUrl] = useState('')
    const [photoUrl, setPhotoUrl] = useState('')
    const [material, setMaterial] = useState('')
    const [description, setDescription] = useState('')

    const [loading, setLoading] = useState(false)
    const supabase = createClient()

    if (!isOpen) return null

    const handleSave = async () => {
        if (!name) return
        setLoading(true)
        try {
            const payload = {
                name,
                type,
                description: description || t('session_form.desc_default') || 'Creado desde sesión',
                material: material,
                media_url: mediaUrl || null,
                photo_url: photoUrl || null
            }

            const { data, error } = await supabase.from('exercises').insert(payload).select().single()

            if (error) throw error
            onSave(data)
            onClose()
            // Reset form
            setName('')
            setMediaUrl('')
            setPhotoUrl('')
            setMaterial('')
            setDescription('')
        } catch (e: any) {
            alert(e.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
            <div className="bg-white dark:bg-zinc-900 w-full max-w-lg rounded-3xl shadow-2xl p-6 border border-white/20 max-h-[90vh] overflow-y-auto">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2 border-b border-border/50 pb-4">
                    <Dumbbell className="w-6 h-6 text-blue-500" /> Nuevo Ejercicio
                </h3>

                <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="label text-xs font-bold mb-1.5 block">Nombre Ejercicio <span className="text-red-500">*</span></label>
                            <input autoFocus value={name} onChange={e => setName(e.target.value)} className="input w-full bg-slate-50 dark:bg-zinc-800 border-border" placeholder="Ej: Sentadilla Búlgara" />
                        </div>

                        <div>
                            <label className="label text-xs font-bold mb-1.5 block">Tipo</label>
                            <select value={type} onChange={e => setType(e.target.value)} className="input w-full bg-slate-50 dark:bg-zinc-800 border-border">
                                {EXERCISE_TYPES.map((group, idx) => (
                                    group.options ? (
                                        <optgroup key={idx} label={group.label}>
                                            {group.options.map(opt => (
                                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                                            ))}
                                        </optgroup>
                                    ) : (
                                        <option key={group.value} value={group.value}>{group.label}</option>
                                    )
                                ))}
                                <option value="other">Otro</option>
                            </select>
                        </div>

                        <div>
                            <label className="label text-xs font-bold mb-1.5 block">Material</label>
                            <input value={material} onChange={e => setMaterial(e.target.value)} className="input w-full bg-slate-50 dark:bg-zinc-800 border-border" placeholder="Ej: Mancuernas, Gomas" />
                        </div>

                        <div className="col-span-2">
                            <label className="text-xs font-bold mb-1.5 block opacity-60">Foto/Vídeo (Archivo)</label>
                            <div className="flex flex-col md:flex-row items-center gap-4 p-4 bg-slate-50 dark:bg-zinc-800 rounded-2xl border border-border">
                                <ImageUploader
                                    currentImage={photoUrl}
                                    onUploadComplete={setPhotoUrl}
                                    bucket="images"
                                    path="exercises"
                                    label="Subir Media"
                                />
                                <div className="flex-1">
                                    <div className="mb-3">
                                        <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1 block">{t('session_form.url_label')} (Externo)</label>
                                        <div className="relative">
                                            <LinkIcon className="absolute left-3 top-2.5 w-3.5 h-3.5 text-muted-foreground" />
                                            <input
                                                value={mediaUrl}
                                                onChange={e => setMediaUrl(e.target.value)}
                                                className="input w-full h-9 pl-9 text-xs bg-white dark:bg-zinc-900 border-border"
                                                placeholder="https://youtube.com/..."
                                            />
                                        </div>
                                    </div>
                                    <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/20">
                                        <p className="text-[9px] leading-relaxed text-blue-700 dark:text-blue-300">
                                            Sube una imagen o proporciona un enlace externo.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-span-2">
                            <label className="label text-xs font-bold mb-1.5 block">Descripción / Notas</label>
                            <textarea value={description} onChange={e => setDescription(e.target.value)} className="input w-full h-20 resize-none bg-slate-50 dark:bg-zinc-800 border-border" placeholder="Detalles técnicos..." />
                        </div>
                    </div>

                    <div className="flex gap-3 pt-4 border-t border-border/50">
                        <button type="button" onClick={onClose} className="flex-1 btn btn-ghost hover:bg-slate-100 dark:hover:bg-zinc-800">Cancelar</button>
                        <button type="button" onClick={handleSave} disabled={loading || !name} className="flex-1 btn btn-primary shadow-lg shadow-blue-500/20">
                            {loading ? 'Guardando...' : 'Crear Ejercicio'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

// --- Components ---
const ExerciseInput = ({ value, onChange, placeholder, library, onAddNew, photoUrl, mediaUrl, onSelect }: any) => {
    const { t } = useI18n()
    const [isOpen, setIsOpen] = useState(false)
    const [filterType, setFilterType] = useState('') // New Type Filter
    const wrapperRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }
        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [wrapperRef])

    // Logic to find current exercise details for Hover
    const matchedEx = library.find((e: any) => e.name === value)

    const filteredLib = library
        .filter((e: any) => {
            const matchesName = e.name.toLowerCase().includes(value.toLowerCase())
            const matchesType = filterType ? e.type === filterType : true
            return matchesName && matchesType
        })
        .slice(0, 50)

    return (
        <div className="flex gap-2 items-center" ref={wrapperRef}>
            {/* Type Filter (Mini) */}
            <select
                value={filterType}
                onChange={e => setFilterType(e.target.value)}
                className="h-8 w-32 text-[10px] bg-white dark:bg-zinc-800 border border-input rounded-lg focus:ring-1 focus:ring-primary text-muted-foreground truncate"
                title="Filtrar por tipo"
            >
                <option value="">Todos</option>
                {EXERCISE_TYPES.map((group, idx) => (
                    group.options ? (
                        <optgroup key={idx} label={group.label}>
                            {group.options.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </optgroup>
                    ) : (
                        <option key={group.value} value={group.value}>{group.label}</option>
                    )
                ))}
            </select>

            <div className="relative flex-1">
                <div className="relative">
                    <input
                        type="text" value={value}
                        onChange={(e) => { onChange(e.target.value); setIsOpen(true) }}
                        onFocus={(e) => {
                            e.target.select(); // Select all text to allow easy overwrite
                            setIsOpen(true);
                        }}
                        className="input h-8 text-xs w-full pr-16" placeholder={placeholder} // pr-16 for icons
                    />

                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        {/* Clear Button */}
                        {value && (
                            <button
                                type="button"
                                onClick={() => { onChange(''); setIsOpen(true); }}
                                className="p-0.5 rounded-full hover:bg-slate-200 text-slate-400 z-30"
                            >
                                <X className="w-3 h-3" />
                            </button>
                        )}

                        {/* Hover Preview Icon */}
                        {(photoUrl || mediaUrl || matchedEx) && (
                            <div className="group/preview cursor-help z-20">
                                <Eye className={`w-3 h-3 ${(photoUrl || mediaUrl || (matchedEx && (matchedEx.photo_url || matchedEx.media_url))) ? 'text-blue-500' : 'text-slate-400'}`} />

                                {(photoUrl || (matchedEx?.photo_url) || mediaUrl || (matchedEx?.media_url)) ? (
                                    <div className="hidden group-hover/preview:block absolute bottom-full right-0 mb-2 w-48 aspect-video bg-black rounded-lg shadow-xl overflow-hidden border border-white/20 z-[99] animate-in fade-in zoom-in-95 duration-200 pointer-events-none flex items-center justify-center">
                                        <ExerciseImage src={photoUrl || (matchedEx?.photo_url) || mediaUrl || (matchedEx?.media_url)} name={value} />
                                        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-2 text-[10px] text-white font-medium truncate">
                                            {value}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="hidden group-hover/preview:block absolute bottom-full right-0 mb-2 px-2 py-1 bg-black text-white text-[10px] rounded whitespace-nowrap z-[99] pointer-events-none">
                                        Sin vista previa
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {isOpen && (
                    <div className="absolute z-50 w-full mt-1 bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                        {filteredLib.length > 0 ? filteredLib.map((ex: any) => (
                            <button
                                key={ex.id}
                                type="button"
                                onClick={() => {
                                    if (onSelect) onSelect(ex)
                                    else onChange(ex.name)
                                    setIsOpen(false)
                                }}
                                className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 dark:hover:bg-blue-900/20 text-foreground flex justify-between group"
                            >
                                <span>{ex.name}</span>
                                <span className="text-[10px] text-muted-foreground capitalize bg-muted px-1.5 py-0.5 rounded group-hover:bg-white">{ex.type}</span>
                            </button>
                        )) : (
                            <div className="px-3 py-4 text-center text-muted-foreground italic text-[10px]">
                                {t('library.no_results') || 'Sin resultados'}
                            </div>
                        )}
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault(); // Prevent blur
                                e.stopPropagation();
                                setIsOpen(false);
                                onAddNew();
                            }}
                            className="w-full text-left px-3 py-3 text-xs text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-900/10 hover:bg-blue-100 dark:hover:bg-blue-900/30 font-bold border-t border-border flex items-center gap-2 sticky bottom-0 backdrop-blur-sm"
                        >
                            <Plus className="w-3 h-3" /> Crear Nuevo...
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}
