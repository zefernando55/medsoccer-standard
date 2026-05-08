'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import {
    Plus, Trash2, Search, Check, User, Dumbbell, Tractor, ChevronDown, ChevronUp,
    Calendar, Clock, Target, Box, Activity, Eye, X, Bell, TrendingUp, Flame,
    Scale, Heart, Zap, Gauge, BarChart3, FileText, Printer, Weight, Users,
    Link as LinkIcon, Image as ImageIcon, Copy, PenTool, GripVertical
} from 'lucide-react'
import { useTeamSelection } from '@/hooks/useTeamSelection'
import TacticalBoardModal from '@/components/tactical-board/TacticalBoardModal'
import Image from 'next/image'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import SessionReport from './SessionReport'
import { EXERCISE_TYPES, FACILITIES, MATERIALS } from '@/lib/constants'
import ExerciseImage from './ExerciseImage'
import { useI18n } from '@/lib/i18n/I18nContext'
import ImageUploader from '@/components/shared/ImageUploader'
import { useMethodology } from '@/hooks/useMethodology'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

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
    category?: string // Para filtrado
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
    wellness?: any[]
    methodologyData?: {
        phases: any[]
        exerciseTypes: any[]
        treatments: any[]
    }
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
    readOnly = false,
    wellness = [],
    methodologyData
}: ReadaptationSessionFormProps) {
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [isNewExerciseModalOpen, setIsNewExerciseModalOpen] = useState(false)
    const [showReportPreview, setShowReportPreview] = useState(false)
    const [isPreparingPrint, setIsPreparingPrint] = useState(false)
    const [localLibrary, setLocalLibrary] = useState(libraryExercises) // Local Copy for immediate updates
    const { organization, loading: orgLoading } = useCurrentOrganization()
    const router = useRouter()
    const supabase = createClient()
    const { t, language } = useI18n()
    const { phases, exerciseTypes, loading: methodologyLoading, getTranslatedName } = useMethodology(methodologyData)
    const { organizationId } = useOrganizationId()
    const { selectedTeamId } = useTeamSelection()

    const existingTags = useMemo(() => {
        const s = new Set<string>()
        localLibrary.forEach((ex: any) => {
            if (Array.isArray(ex.tags)) {
                ex.tags.forEach((t: string) => s.add(t))
            }
        })
        return Array.from(s).sort()
    }, [localLibrary])

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const [customFacilities, setCustomFacilities] = useState<string[]>([])
    const [customMaterials, setCustomMaterials] = useState<string[]>([])
    const [newFacInput, setNewFacInput] = useState('')
    const [newMatInput, setNewMatInput] = useState('')

    useEffect(() => {
        if (organization?.settings) {
            if (organization.settings.custom_facilities) setCustomFacilities(organization.settings.custom_facilities)
            if (organization.settings.custom_materials) setCustomMaterials(organization.settings.custom_materials)
        }
    }, [organization])

    const availableFacilities = useMemo(() => Array.from(new Set([...FACILITIES, ...customFacilities])), [customFacilities])
    const availableMaterials = useMemo(() => Array.from(new Set([...MATERIALS, ...customMaterials])), [customMaterials])

    const handleAddCustomFacility = async () => {
        const val = newFacInput.trim()
        if (val && !availableFacilities.includes(val)) {
            const updated = [...customFacilities, val]
            setCustomFacilities(updated)
            setFormData(prev => ({ ...prev, facility: [...prev.facility, val] }))
            if (organizationId) {
                await supabase.from('organizations').update({
                    settings: { ...organization?.settings, custom_facilities: updated }
                }).eq('id', organizationId)
            }
        }
        setNewFacInput('')
    }

    const handleAddCustomMaterial = async () => {
        const val = newMatInput.trim()
        if (val && !availableMaterials.includes(val)) {
            const updated = [...customMaterials, val]
            setCustomMaterials(updated)
            setFormData(prev => ({ ...prev, material: [...prev.material, val] }))
            if (organizationId) {
                await supabase.from('organizations').update({
                    settings: { ...organization?.settings, custom_materials: updated }
                }).eq('id', organizationId)
            }
        }
        setNewMatInput('')
    }

    const handleDragEndGym = (event: any) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            setGymExercises((items) => {
                const oldIndex = items.findIndex(i => i.id === active.id);
                const newIndex = items.findIndex(i => i.id === over.id);
                return arrayMove(items, oldIndex, newIndex);
            });
        }
    };

    const handleDragEndField = (event: any) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            setFieldExercises((items) => {
                const oldIndex = items.findIndex(i => i.id === active.id);
                const newIndex = items.findIndex(i => i.id === over.id);
                return arrayMove(items, oldIndex, newIndex);
            });
        }
    };

    const parsedExercises = useMemo(() => {
        if (!initialData?.exercises) return [];
        try {
            return typeof initialData.exercises === 'string'
                ? JSON.parse(initialData.exercises)
                : initialData.exercises;
        } catch (e) {
            console.error("❌ Error parsing exercises:", e);
            return [];
        }
    }, [initialData?.exercises]);

    // --- State ---
    const [selectedPlayerId, setSelectedPlayerId] = useState(initialData?.player_id || '')
    const [selectedInjuryId, setSelectedInjuryId] = useState(initialData?.injury_id || '')

    // Exercises
    const [gymExercises, setGymExercises] = useState<Exercise[]>(() =>
        Array.isArray(parsedExercises) ? parsedExercises.filter((e: any) => e.type === 'gym') : []
    )
    const [fieldExercises, setFieldExercises] = useState<Exercise[]>(() =>
        Array.isArray(parsedExercises) ? parsedExercises.filter((e: any) => e.type === 'field') : []
    )

    // Historical Sessions for Load Metrics
    const [playerSessions, setPlayerSessions] = useState<any[]>([])
    const [gpsMaxValues, setGpsMaxValues] = useState<any>({ match: {} })

    // Form Data
    const [formData, setFormData] = useState({
        session_date: initialData?.session_date?.split('T')[0] || new Date().toISOString().split('T')[0],
        session_time: initialData?.session_time || '10:00',
        session_number: initialData?.session_number || 1, // Prioridad visibilidad
        microcycle: initialData?.microcycle || '',

        objective: initialData?.objective || '',
        work_type: initialData?.work_type || 'mixed', // gym, field, mixed, other
        phase: initialData?.phase || '', // Fase de la sesion (user requested)

        facility: initialData?.facility ? initialData.facility.split(', ').filter(Boolean) : [],
        material: initialData?.material ? initialData.material.split(', ').filter(Boolean) : [],

        duration_minutes: initialData?.duration_minutes || 60,
        rpe: initialData?.rpe ?? null, // Default to null so player/staff can fill it
        intensity: initialData?.intensity || 'medium',
        observations: initialData?.observations || '',
        photo_url: initialData?.photo_url || '',
        staff_id: initialData?.staff_id || '',
        session_type: initialData?.session_type || 'readaptation'
    })

    // --- Load Initial Data ---
    useEffect(() => {
        if (initialData) {
            console.log('📡 ReadaptationSessionForm - Loading initialData:', initialData);
            setSelectedPlayerId(initialData.player_id || '')
            setSelectedInjuryId(initialData.injury_id || '')

            setFormData(prev => ({
                ...prev,
                session_date: initialData.session_date?.split('T')[0] || prev.session_date,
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
                    console.error("❌ Error parsing exercises in useEffect", e)
                }
            }
        }
    }, [initialData])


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

        const fetchGpsMax = async () => {
            if (!selectedPlayerId) {
                setGpsMaxValues({ match: {} })
                return
            }
            const { data } = await supabase
                .from('external_load')
                .select('*')
                .eq('player_id', selectedPlayerId)
                .eq('session_type', 'match')

            if (data && data.length > 0) {
                const metrics = [
                    'total_distance', 'total_distance_min', 'hsr_total', 'hsr_21_24', 'hsr_24_28',
                    'hsr_plus_28', 'max_speed', 'player_load', 'hmld', 'accelerations',
                    'decelerations', 'red_zone', 'hsr_efforts', 'hr_max', 'hr_max_percent', 'running_imbalance'
                ]
                const maxes: any = {}
                metrics.forEach(m => {
                    const values = data.map(d => Number(d[m]) || 0)
                    maxes[m] = Math.max(...values)
                })
                setGpsMaxValues({ match: maxes })
            }
        }

        // Ejecutamos ambas en paralelo para mayor velocidad
        Promise.all([fetchPlayerSessions(), fetchGpsMax()])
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

    const showGym = formData.work_type === 'gym' || formData.work_type === 'mixed'
    const showField = formData.work_type === 'field' || formData.work_type === 'mixed'

    const handleDuplicate = () => {
        if (!initialData?.id) return
        router.push(`/sessions/new?copy_from=${initialData.id}`)
    }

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
            kg: '',
            duration: '',
            session_part: 'Parte Principal',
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


    // --- RPE Logs logic removed to prevent auto-filling with past values ---
    useEffect(() => {
        // We no longer auto-fill RPE from previous logs as requested.
        // This ensures the warning bell is shown for new sessions.
    }, [selectedPlayerId, formData.session_date])

    const handleDelete = async () => {

        if (!initialData?.id) return
        if (!confirm(t('session_form.confirm_delete'))) return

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

    const handlePrintReport = () => {
        setIsPreparingPrint(true)
        setTimeout(() => {
            window.print()
            // Damos tiempo a la impresora a capturar el contenido antes de desmontar el portal
            setTimeout(() => setIsPreparingPrint(false), 2000)
        }, 800)
    }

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
                rpe: formData.rpe,
                intensity: formData.intensity,
                observations: formData.observations,

                exercises: JSON.stringify(finalExercises),
                gym_volume: gymVolume,
                staff_id: formData.staff_id || null,
                team_id: selectedTeamId || null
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
                    .eq('organization_id', organizationId)

                if (existingSessions && existingSessions.length > 0) {
                    throw new Error(t('session_form.error_duplicate'))
                }

                if (!organizationId) throw new Error('No organization found')
                const { error: insertError } = await supabase
                    .from('sessions')
                    .insert({ ...payload, organization_id: organizationId })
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
            const errorMessage = error.message || t('sessions.error_save')
            setErrorMsg(errorMessage)
            window.scrollTo({ top: 0, behavior: 'smooth' })

            // Mostrar también un alert para asegurar que el usuario vea el error
            alert(`${t('common.error')}: ${errorMessage}`)
        } finally {
            setLoading(false)
        }
    }



    // Calculate days since injury

    // Calculate days since injury
    const daysSinceInjury = selectedInjury ? Math.floor((new Date().getTime() - new Date(selectedInjury.injury_date).getTime()) / (1000 * 3600 * 24)) : 0

    // ... helpers and state ...

    // Helper para el semáforo de intensidad (Porcentaje respecto al Máximo en Partido)
    const getIntensityColor = (pct: number) => {
        if (pct >= 40 && pct <= 60) return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
        if ((pct > 20 && pct < 40) || (pct > 60 && pct < 80)) return 'text-orange-400 bg-orange-400/10 border-orange-400/20'
        return 'text-red-400 bg-red-400/10 border-red-400/20'
    }

    const renderMetricWithPct = (label: string, value: any, unit: string, key: string, isSmall = false) => {
        if (!externalLoad) return null
        let valNum = Number(value || 0)

        // Corrección de escala para imbalance (error de Catapult Gen2)
        if (key === 'running_imbalance' && valNum > 100) valNum = valNum / 100

        let pct: number | null = null
        const referenceValue = key === 'running_imbalance' && gpsMaxValues.match[key] > 100
            ? gpsMaxValues.match[key] / 100
            : gpsMaxValues.match[key]

        if (referenceValue > 0) {
            pct = (valNum / referenceValue) * 100
        }

        return (
            <div className={`flex flex-col ${isSmall ? 'gap-0.5' : 'gap-1'} w-full overflow-hidden`}>
                <div className="flex items-center justify-between w-full gap-2">
                    <p className={`${isSmall ? 'text-[8px]' : 'text-[9px]'} font-bold text-slate-500 uppercase truncate tracking-tight`}>
                        {label}
                    </p>
                    {pct !== null && (
                        <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full border border-white/5 ${getIntensityColor(pct)} shrink-0 shadow-sm leading-none`}>
                            {pct.toFixed(0)}%
                        </span>
                    )}
                </div>
                <p className={`${isSmall ? 'text-xs font-black' : 'text-lg font-black'} ${key === 'max_speed' ? 'text-yellow-50' : ''} truncate leading-none`}>
                    {valNum.toFixed(key === 'total_distance' || key === 'player_load' ? 2 : (unit === 'km/h' || unit === 'm/min' || key === 'running_imbalance' ? 1 : 0))}
                    <span className={`${isSmall ? 'text-[8px]' : 'text-xs'} text-slate-500 ml-1 font-medium`}>{unit}</span>
                </p>
            </div>
        )
    }

    return (
        <>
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
                            <div className="absolute top-0 right-0 p-40 bg-primary/50/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

                            <div className="relative">
                                <div className="w-24 h-24 bg-white/10 backdrop-blur-md rounded-[2rem] flex items-center justify-center mx-auto mb-8 border border-white/20 shadow-inner">
                                    <User className="w-12 h-12 text-blue-300" />
                                </div>
                                <h2 className="text-4xl font-black mb-4 tracking-tight">{t('sessions.readapt_select_player')}</h2>
                                <p className="text-blue-200/60 mb-12 text-xl max-w-lg mx-auto">{t('sessions.readapt_select_subtitle')}</p>

                                <div className="max-w-lg mx-auto relative group">
                                    <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 text-blue-400 pointer-events-none group-hover:text-white transition-colors z-10" />
                                    <select
                                        className="w-full text-2xl py-6 pl-10 pr-16 text-white bg-blue-800/40 border border-primary/50 rounded-[2rem] appearance-none focus:ring-4 focus:ring-primary/50/20 focus:border-blue-400 transition-all cursor-pointer shadow-xl backdrop-blur-sm font-bold hover:bg-blue-800/60"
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
                            <div
                                className="rounded-3xl shadow-lg text-white overflow-hidden relative transition-colors duration-500"
                                style={{ backgroundColor: phases.find(p => getTranslatedName(p) === formData.phase || p.name_es === formData.phase || p.name_en === formData.phase)?.color }}
                            >
                                <div className="absolute inset-0 bg-black/10"></div> {/* Overlay */}
                                <div className="relative p-6 flex flex-col md:flex-row items-center gap-6 justify-between">

                                    {/* --- PLAYER INFO --- */}
                                    <div className="flex items-center gap-4">
                                        <div className="relative group/wellness-info shrink-0">
                                            <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-white/20 backdrop-blur border-2 border-white/50 overflow-hidden shadow-inner shrink-0 text-white">
                                                {selectedPlayer?.photo_url ? (
                                                    <Image src={selectedPlayer.photo_url} alt={selectedPlayer.name} width={80} height={80} className="object-cover w-full h-full" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-xl font-bold">
                                                        {selectedPlayer?.name?.charAt(0)}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Wellness Indicator Over Avatar */}
                                            {(() => {
                                                const todayWellness = wellness.find(w => w.player_id === selectedPlayerId)
                                                if (!todayWellness) return (
                                                    <div className="absolute -top-1 -left-1 w-8 h-8 rounded-xl flex items-center justify-center bg-black/40 border border-white/20 text-white/40 text-[10px] font-bold z-10">
                                                        ?
                                                    </div>
                                                )

                                                const sleep = todayWellness.sleep_quality || 3
                                                const stress = 6 - (todayWellness.stress_level || 3)
                                                const fatigue = 6 - (todayWellness.fatigue_level || 3)
                                                const pain = 6 - (todayWellness.pain_level || 3)
                                                const mood = todayWellness.mood_level || 3
                                                const avg = (sleep + stress + fatigue + pain + mood) / 5
                                                const score = avg.toFixed(1)

                                                let colorClass = 'bg-rose-500/80 text-white'
                                                if (avg >= 4) colorClass = 'bg-emerald-500/80 text-white'
                                                else if (avg >= 3) colorClass = 'bg-amber-500/80 text-white'

                                                return (
                                                    <>
                                                        <div className={`absolute -top-1 -left-1 w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-black border border-white/40 backdrop-blur-md shadow-lg ${colorClass} cursor-help transition-all hover:scale-110 z-10`}>
                                                            {score}
                                                        </div>

                                                        {/* Tooltip */}
                                                        <div className="absolute left-0 bottom-full mb-3 w-56 bg-zinc-900/95 backdrop-blur-xl border border-white/10 shadow-2xl rounded-[2rem] p-4 text-[10px] opacity-0 group-hover/wellness-info:opacity-100 transition-all z-[100] pointer-events-none scale-95 group-hover/wellness-info:scale-100 origin-bottom-left duration-200">
                                                            <h4 className="font-black text-white mb-3 border-b border-white/5 pb-2 flex items-center gap-2 uppercase tracking-widest text-[8px]">
                                                                <Activity className="w-3 h-3 text-primary" />
                                                                {t('players.card.wellness_today') || 'Wellness'}
                                                            </h4>
                                                            <div className="space-y-2.5">
                                                                {[
                                                                    { label: t('players.card.sleep'), value: todayWellness.sleep_quality },
                                                                    { label: t('players.card.stress'), value: todayWellness.stress_level },
                                                                    { label: t('players.card.fatigue'), value: todayWellness.fatigue_level },
                                                                    { label: t('players.card.pain'), value: todayWellness.pain_level },
                                                                    { label: 'Humor', value: todayWellness.mood_level || 3 }
                                                                ].map((stat) => (
                                                                    <div key={stat.label} className="flex flex-col gap-1">
                                                                        <div className="flex justify-between items-center">
                                                                            <span className="text-white/40 font-black uppercase tracking-tighter text-[7.5px]">{stat.label}</span>
                                                                            <span className="font-black text-[7.5px] text-white">{stat.value}/5</span>
                                                                        </div>
                                                                        <div className="w-full h-0.5 bg-white/10 rounded-full overflow-hidden">
                                                                            <div
                                                                                className={`h-full rounded-full transition-all duration-500 ${stat.label === 'Sueño' || stat.label === 'Humor' || stat.label === 'Ánimo'
                                                                                    ? (stat.value >= 4 ? 'bg-emerald-500' : stat.value >= 3 ? 'bg-amber-500' : 'bg-rose-500')
                                                                                    : (stat.value <= 2 ? 'bg-emerald-500' : stat.value <= 3 ? 'bg-amber-500' : 'bg-rose-500')
                                                                                    }`}
                                                                                style={{ width: `${(stat.value / 5) * 100}%` }}
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </>
                                                )
                                            })()}
                                        </div>
                                        <div className="text-left">
                                            <p className="text-white/80 font-bold text-xs md:text-sm uppercase tracking-wider">#{selectedPlayer?.number || '-'}</p>
                                            <h2 className="text-xl md:text-3xl font-bold leading-none">{selectedPlayer?.name}</h2>
                                        </div>
                                    </div>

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
                                                    {selectedInjury ? new Date(selectedInjury.injury_date).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : t('session_form.associate_injury')}
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="text-white/60 italic">{t('sessions.no_active_injuries')}</div>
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
                                                <input type="number" value={formData.duration_minutes || 0} onChange={e => setFormData({ ...formData, duration_minutes: parseInt(e.target.value) || 0 })} className="input text-xs w-full bg-input/50 border-transparent hover:border-border focus:border-primary h-9 pl-8 pr-2 rounded-xl font-bold" placeholder="Min" />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2">
                                            <input type="text" value={formData.microcycle} onChange={e => setFormData({ ...formData, microcycle: e.target.value })} className="input text-xs w-full bg-input/50 border-transparent h-9 px-3 rounded-xl" placeholder={t('session_form.microcycle')} />
                                            <input type="number" value={formData.session_number || 0} onChange={e => setFormData({ ...formData, session_number: parseInt(e.target.value) || 0 })} className="input text-xs w-full bg-input/50 border-transparent h-9 px-3 rounded-xl text-center font-bold" placeholder={t('session_form.session_no')} />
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
                                            placeholder={t('session_form.observations_placeholder')}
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
                                            {phases.map(p => (
                                                <option key={p.id} value={getTranslatedName(p)} className="text-foreground dark:bg-zinc-900">
                                                    {getTranslatedName(p)}
                                                </option>
                                            ))}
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
                                                    <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-1.5 p-1 bg-white/50 dark:bg-zinc-800/50 rounded-xl border border-black/5 dark:border-white/5">
                                                        <div className="p-1 mb-1 border-b border-border">
                                                            <input
                                                                type="text"
                                                                value={newFacInput}
                                                                onChange={e => setNewFacInput(e.target.value)}
                                                                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomFacility(); } }}
                                                                placeholder="Añadir nueva..."
                                                                className="w-full text-[10px] bg-transparent border-none focus:ring-0 px-1 py-0.5 outline-none"
                                                            />
                                                        </div>
                                                        {availableFacilities.map(fac => (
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
                                                    <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-1.5 p-1 bg-white/50 dark:bg-zinc-800/50 rounded-xl border border-black/5 dark:border-white/5">
                                                        <div className="p-1 mb-1 border-b border-border">
                                                            <input
                                                                type="text"
                                                                value={newMatInput}
                                                                onChange={e => setNewMatInput(e.target.value)}
                                                                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomMaterial(); } }}
                                                                placeholder="Añadir nuevo..."
                                                                className="w-full text-[10px] bg-transparent border-none focus:ring-0 px-1 py-0.5 outline-none"
                                                            />
                                                        </div>
                                                        {availableMaterials.map(mat => (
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
                                                        )) : <span className="text-[9px] text-muted-foreground italic opacity-50">{t('session_form.material_none')}</span>}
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
                                                        <h4 className="text-[10px] font-black uppercase tracking-widest opacity-80">{t('session_form.volume_readaptation')}</h4>
                                                        <p className="text-[8px] opacity-60 italic">{t('session_form.volume_mechanical')}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-4xl font-black">{gymVolume.toLocaleString()}</span>
                                                    <span className="text-xs font-bold opacity-60 uppercase tracking-widest">kg</span>
                                                </div>
                                                <div className="mt-4 pt-4 border-t border-white/10 flex justify-between items-center text-[9px] font-bold uppercase tracking-widest opacity-80">
                                                    <span>{gymExercises.length} {t('session_form.exercises_count') || 'Ejercicios'}</span>
                                                    <span>{t('session_form.volume_formula')}</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* TARJETA 4: Métricas de Carga (lg:col-span-3 - NUEVA) */}
                                <div className="lg:col-span-3 card bg-slate-100 dark:bg-zinc-900 p-5 border border-slate-200 dark:border-zinc-800 rounded-[2rem] shadow-xl h-full flex flex-col relative overflow-hidden group">
                                    {/* ... (contenido existente de tarjeta 4) ... */}
                                    {formData.rpe === null && (
                                        <div className="absolute top-4 right-4 animate-bounce">
                                            <div className="relative">
                                                <Bell className="w-5 h-5 text-red-500 fill-red-500/10" />
                                                <div className="absolute top-0 right-0 w-2 h-2 bg-red-600 rounded-full border-2 border-white dark:border-zinc-900"></div>
                                            </div>
                                        </div>
                                    )}

                                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-4 block">{t('session_form.load_performance') || 'Carga y Rendimiento'}</label>

                                    <div className="flex-1 space-y-4">
                                        {/* RPE Manual / Semaforo */}
                                        <div className="bg-white dark:bg-zinc-800 p-3 rounded-2xl border border-slate-100 dark:border-zinc-700 shadow-sm">
                                            <div className="flex justify-between items-center mb-2">
                                                <span className="text-[10px] font-bold text-muted-foreground">RPE Percibido</span>
                                                <div className={`
                                                    px-2 py-0.5 rounded-full text-[10px] font-black
                                                    ${formData.rpe === null ? 'bg-slate-100 text-slate-400' :
                                                        formData.rpe <= 3 ? 'bg-green-100 text-green-700' :
                                                            formData.rpe <= 6 ? 'bg-yellow-100 text-yellow-700' :
                                                                'bg-red-100 text-red-700'}
                                                `}>
                                                    {formData.rpe === null ? t('session_form.pending') || 'PENDIENTE' : `${formData.rpe}/10`}
                                                </div>
                                            </div>
                                            <input
                                                type="range" min="0" max="10" step="1"
                                                value={formData.rpe ?? 0}
                                                onChange={e => setFormData({ ...formData, rpe: parseInt(e.target.value) })}
                                                className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-primary ${formData.rpe === null ? 'opacity-50' : ''}`}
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
                                </div>
                            </div>

                            <p className="text-[8px] text-muted-foreground mt-3 italic text-center">
                                {loadMetrics.ratio > 1.3 ? `⚠️ ${t('session_form.injury_risk_high') || 'Riesgo de lesión elevado'}` : `✅ ${t('session_form.optimal_load') || 'Carga óptima de trabajo'}`}
                            </p>

                            {/* --- SECCIÓN DE EJERCICIOS --- */}
                            <div className="lg:col-span-12 space-y-6 mt-8">
                                <div className="flex items-center justify-between px-2">
                                    <h3 className="text-base font-bold uppercase tracking-widest flex items-center gap-2">
                                        <Dumbbell className="w-5 h-5 text-primary" /> {t('session_form.work_plan')}
                                    </h3>
                                    <div className="flex gap-2">
                                        {showGym && (
                                            <button type="button" onClick={() => addExercise('gym')} className="btn btn-sm bg-primary hover:bg-primary text-white rounded-xl px-4 font-bold border-none shadow-lg">
                                                {t('session_form.add_gym')}
                                            </button>
                                        )}
                                        {showField && (
                                            <button type="button" onClick={() => addExercise('field')} className="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-4 font-bold border-none shadow-lg">
                                                {t('session_form.add_field')}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    {/* Ejercicios de Gimnasio */}
                                    {showGym && gymExercises.length > 0 && (
                                        <div className="card bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-sm">
                                            <div className="p-3 bg-primary/5 dark:bg-blue-900/10 border-b border-blue-100 dark:border-blue-900/20 text-primary font-bold text-[10px] uppercase tracking-widest flex items-center gap-2 rounded-t-3xl">
                                                <div className="w-2 h-2 rounded-full bg-primary" /> {t('session_form.gym_label')}
                                            </div>
                                            <div className="p-3 space-y-2">
                                                <ExerciseHeader />
                                                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndGym}>
                                                    <SortableContext items={gymExercises.map(e => e.id)} strategy={verticalListSortingStrategy}>
                                                        {gymExercises.map((ex, idx) => (
                                                            <SortableExerciseRow
                                                                key={ex.id}
                                                                ex={ex}
                                                                onUpdate={(field: keyof Exercise, val: any) => updateExercise('gym', idx, field, val)}
                                                                onRemove={() => removeExercise('gym', idx)}
                                                                library={localLibrary}
                                                                onAddNew={() => setIsNewExerciseModalOpen(true)}
                                                                type="gym"
                                                                exerciseTypes={exerciseTypes}
                                                                getTranslatedName={getTranslatedName}
                                                            />
                                                        ))}
                                                    </SortableContext>
                                                </DndContext>
                                            </div>
                                        </div>
                                    )}

                                    {/* Ejercicios de Campo */}
                                    {showField && fieldExercises.length > 0 && (
                                        <div className="card bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-sm">
                                            <div className="p-3 bg-emerald-50 dark:bg-emerald-900/10 border-b border-emerald-100 dark:border-emerald-900/20 text-emerald-600 font-bold text-[10px] uppercase tracking-widest flex items-center gap-2 rounded-t-3xl">
                                                <div className="w-2 h-2 rounded-full bg-emerald-600" /> {t('session_form.field_label')}
                                            </div>
                                            <div className="p-3 space-y-2">
                                                <ExerciseHeader />
                                                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndField}>
                                                    <SortableContext items={fieldExercises.map(e => e.id)} strategy={verticalListSortingStrategy}>
                                                        {fieldExercises.map((ex, idx) => (
                                                            <SortableExerciseRow
                                                                key={ex.id}
                                                                ex={ex}
                                                                onUpdate={(field: keyof Exercise, val: any) => updateExercise('field', idx, field, val)}
                                                                onRemove={() => removeExercise('field', idx)}
                                                                library={localLibrary}
                                                                onAddNew={() => setIsNewExerciseModalOpen(true)}
                                                                type="field"
                                                                exerciseTypes={exerciseTypes}
                                                                getTranslatedName={getTranslatedName}
                                                            />
                                                        ))}
                                                    </SortableContext>
                                                </DndContext>
                                            </div>
                                        </div>
                                    )}

                                    {!gymExercises.length && !fieldExercises.length && (
                                        <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-zinc-800 rounded-[2rem] text-muted-foreground text-xs italic bg-slate-50/50">
                                            No se han añadido ejercicios a esta sesión
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* --- GPS FULL WIDTH CARD (REDESIGNED) --- */}
                            {externalLoad && (
                                <div className="lg:col-span-12 card bg-slate-900 text-white p-8 border border-slate-800 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                                    {/* Ambient Background Blobs */}
                                    <div className="absolute top-0 right-0 p-40 bg-primary/50/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
                                    <div className="absolute bottom-0 left-0 p-32 bg-purple-500/5 rounded-full blur-3xl -ml-16 -mb-16 pointer-events-none"></div>

                                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 relative gap-4">
                                        <div className="flex items-center gap-4">
                                            <div className="p-3 bg-primary/50/20 rounded-2xl backdrop-blur-md border border-blue-400/20 shadow-lg">
                                                <Activity className="w-6 h-6 text-blue-400" />
                                            </div>
                                            <div>
                                                <h3 className="font-black text-2xl tracking-tight leading-none">{t('report.external_load_gps')}</h3>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <p className="text-slate-400 text-xs font-medium italic">{t('report.auto_sync')}</p>
                                                    {externalLoad.matched_automatically && (
                                                        <div className="flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 rounded-full">
                                                            <LinkIcon className="w-3 h-3 text-emerald-400" />
                                                            <span className="text-[9px] font-black text-emerald-300 uppercase tracking-wide">
                                                                {t('common.linked')} {externalLoad.match_confidence ? `(${Math.round(externalLoad.match_confidence)}%)` : ''}
                                                            </span>
                                                        </div>
                                                    )}
                                                    {externalLoad.session_label && (
                                                        <div className="bg-primary/50/20 border border-blue-400/30 px-2 py-0.5 rounded-full">
                                                            <span className="text-[9px] font-black text-blue-300 uppercase tracking-wide">
                                                                {externalLoad.session_label}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-4 border border-slate-700/50 flex flex-row items-center gap-4">
                                            <div className="text-right">
                                                {renderMetricWithPct(t('report.total_volume'), externalLoad.total_distance, 'm', 'total_distance')}
                                            </div>
                                            <div className="w-px h-10 bg-slate-700"></div>
                                            <div className="text-right">
                                                {renderMetricWithPct(t('report.player_load'), externalLoad.player_load, 'ua', 'player_load')}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
                                        <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm space-y-4">
                                            <div className="flex items-center gap-2 mb-2">
                                                <Zap className="w-4 h-4 text-yellow-400" />
                                                <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">{t('report.intensity_speed')}</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                {renderMetricWithPct(t('report.dist_min'), externalLoad.total_distance_min, 'm/min', 'total_distance_min')}
                                                {renderMetricWithPct(t('report.max_speed'), externalLoad.max_speed, 'km/h', 'max_speed')}
                                            </div>
                                        </div>

                                        <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm flex flex-col justify-between">
                                            <div className="flex items-center gap-2 mb-3">
                                                <Flame className="w-4 h-4 text-orange-500" />
                                                <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">High Speed Running</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-y-4 gap-x-2">
                                                <div className="col-span-2 flex items-end justify-between border-b border-slate-700/50 pb-2 mb-1">
                                                    {renderMetricWithPct(t('report.hsr_total'), externalLoad.hsr_total, 'm', 'hsr_total')}
                                                </div>
                                                <div className="text-center bg-slate-900/40 rounded-xl py-2">
                                                    {renderMetricWithPct('HSR 21-24', externalLoad.hsr_21_24, 'm', 'hsr_21_24', true)}
                                                </div>
                                                <div className="text-center bg-slate-900/40 rounded-xl py-2">
                                                    {renderMetricWithPct('HSR 24-28', externalLoad.hsr_24_28, 'm', 'hsr_24_28', true)}
                                                </div>
                                                <div className="text-center bg-slate-900/40 rounded-xl py-2">
                                                    {renderMetricWithPct('HSR +28', externalLoad.hsr_plus_28, 'm', 'hsr_plus_28', true)}
                                                </div>
                                                <div className="text-center bg-orange-500/10 rounded-xl py-2 border border-orange-500/20">
                                                    {renderMetricWithPct(t('report.hsr_efforts') || 'Esfuerzos HSR', externalLoad.hsr_efforts, '', 'hsr_efforts', true)}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm space-y-4">
                                            <div className="flex items-center gap-2 mb-2">
                                                <Target className="w-4 h-4 text-purple-400" />
                                                <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Neuromuscular</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                    {renderMetricWithPct(t('report.acc_plus_3'), externalLoad.accelerations, '', 'accelerations')}
                                                </div>
                                                <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                    {renderMetricWithPct(t('report.dcc_plus_3'), externalLoad.decelerations, '', 'decelerations')}
                                                </div>
                                                <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                    {renderMetricWithPct(t('report.explosive_efforts'), externalLoad.explosive_efforts, '', 'explosive_efforts')}
                                                </div>
                                                <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                    {renderMetricWithPct(t('report.hmld'), externalLoad.hmld, 'm', 'hmld')}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm flex flex-col justify-between">
                                            <div>
                                                <div className="flex items-center gap-2 mb-4">
                                                    <Heart className="w-4 h-4 text-red-500" />
                                                    <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">{t('report.health_biomechanics')}</span>
                                                </div>
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between">
                                                        {renderMetricWithPct('F.C. Máxima', externalLoad.hr_max, 'bpm', 'hr_max')}
                                                        <div className="self-center min-w-[50px]">
                                                            {renderMetricWithPct('%', externalLoad.hr_max_percent, '%', 'hr_max_percent', true)}
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-700/50">
                                                        {renderMetricWithPct(t('report.red_zone'), externalLoad.red_zone, 'min', 'red_zone')}
                                                        {renderMetricWithPct(t('report.imbalance'), externalLoad.running_imbalance, '%', 'running_imbalance')}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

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
                                        <span>{t('session_form.delete_session').toUpperCase()}</span>
                                    </button>
                                )}

                                {initialData?.id && (
                                    <button
                                        type="button"
                                        onClick={handleDuplicate}
                                        className="w-full md:w-auto flex items-center justify-center gap-3 bg-blue-50 text-blue-600 hover:bg-blue-100 px-8 py-5 h-16 rounded-2xl transition-all border border-blue-100 font-black text-lg group hover:scale-[1.05] active:scale-95"
                                    >
                                        <Copy className="w-6 h-6 group-hover:scale-110 transition-transform" />
                                        <span>DUPLICAR</span>
                                    </button>
                                )}

                                {/* Preview Button */}
                                <button
                                    type="button"
                                    onClick={() => setShowReportPreview(true)}
                                    className="w-full md:w-auto flex items-center justify-center gap-3 bg-slate-100 hover:bg-slate-200 text-slate-700 px-8 py-5 h-16 rounded-2xl transition-all border border-slate-200 font-black text-lg group hover:scale-[1.05] active:scale-95"
                                >
                                    <FileText className="w-6 h-6 text-primary/50" />
                                    <span>{t('sessions.preview_title').toUpperCase()}</span>
                                </button>

                                {/* Submit Button */}
                                {!readOnly && (
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="w-full md:w-auto flex items-center justify-center gap-3 bg-primary hover:bg-primary text-white px-8 py-5 h-16 rounded-2xl transition-all shadow-[0_20px_50px_rgba(37,99,235,0.4)] font-black text-lg group hover:scale-[1.05] active:scale-95"
                                    >
                                        {loading ? (
                                            <>
                                                <Activity className="w-6 h-6 animate-spin" />
                                                <span>{t('session_form.saving')}</span>
                                            </>
                                        ) : (
                                            <>
                                                <Check className="w-6 h-6 group-hover:scale-110 transition-transform" />
                                                <span>{isEditing ? t('session_form.save_changes') : t('session_form.save_session').toUpperCase()}</span>
                                            </>
                                        )}
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </fieldset >
            </form >

            {/* --- PDF REPORT PREVIEW MODAL --- */}
            {
                showReportPreview && (
                    <div className="fixed inset-0 z-[150] flex flex-col bg-slate-900/90 backdrop-blur-md animate-fade-in p-4 md:p-8">
                        {/* Toolbar */}
                        <div className="max-w-4xl mx-auto w-full flex justify-between items-center mb-6 bg-white/10 p-4 rounded-3xl backdrop-blur-xl border border-white/10 shadow-2xl">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-primary/20 text-primary rounded-2xl">
                                    <FileText className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="text-white font-bold">{t('sessions.preview_title') || 'Vista Previa del Informe'}</h3>
                                    <p className="text-white/50 text-xs uppercase tracking-widest font-bold">{t('report.a4_professional') || 'Formato A4 Profesional'}</p>
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowReportPreview(false)}
                                    className="px-6 py-3 bg-white/5 hover:bg-white/10 text-white rounded-2xl transition-all text-sm font-bold border border-white/10"
                                >
                                    {t('common.cancel')}
                                </button>
                                <button
                                    type="button"
                                    onClick={handlePrintReport}
                                    className="flex items-center gap-2 px-8 py-3 bg-primary hover:bg-primary/90 text-white rounded-2xl transition-all text-sm font-bold shadow-lg shadow-blue-500/20"
                                >
                                    <Printer className="w-4 h-4" />
                                    {t('common.print')}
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
                                    clubSettings={organization}
                                    gpsMaxValues={gpsMaxValues}
                                />
                                {/* Hidden portal for reliable printing - Mounted only when needed */}
                                {isPreparingPrint && (
                                    <SessionReport
                                        forPrint
                                        type="readaptation"
                                        session={formData}
                                        player={selectedPlayer}
                                        injury={selectedInjury}
                                        staff={staff.find(s => s.id === formData.staff_id)}
                                        externalLoad={externalLoad}
                                        gymExercises={gymExercises}
                                        fieldExercises={fieldExercises}
                                        library={localLibrary}
                                        clubSettings={organization}
                                        gpsMaxValues={gpsMaxValues}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                )
            }

            <NewExerciseModal
                isOpen={isNewExerciseModalOpen}
                onClose={() => setIsNewExerciseModalOpen(false)}
                onSave={(newEx: any) => {
                    setLocalLibrary([...localLibrary, newEx])
                }}
                exerciseTypes={exerciseTypes}
                getTranslatedName={getTranslatedName}
                organizationId={organizationId}
                existingTags={existingTags}
            />
        </>
    );
}

{/* --- Quick Exercise Modal --- */ }

function NewExerciseModal({ isOpen, onClose, onSave, exerciseTypes = [], getTranslatedName = () => '', organizationId, existingTags = [] }: any) {
    const { t } = useI18n()
    const [name, setName] = useState('')
    const [type, setType] = useState('')
    const [subtype, setSubtype] = useState('')
    // Additional fields
    const [mediaUrl, setMediaUrl] = useState('')
    const [photoUrl, setPhotoUrl] = useState('')
    const [material, setMaterial] = useState('')
    const [description, setDescription] = useState('')
    const [tags, setTags] = useState<string[]>([])
    const [tagInput, setTagInput] = useState('')
    const [showTagSuggestions, setShowTagSuggestions] = useState(false)

    // Tactical board
    const [tacticalBoardData, setTacticalBoardData] = useState<any>(null)
    const [showTactical, setShowTactical] = useState(false)

    const [loading, setLoading] = useState(false)
    const supabase = createClient()

    useEffect(() => {
        if (isOpen && exerciseTypes.length > 0 && !type) {
            setType(exerciseTypes[0].type_es)
        }
    }, [isOpen, exerciseTypes, type])

    const handleSave = async () => {
        if (!name) return
        if (!organizationId) {
            alert('No organization found')
            return
        }
        setLoading(true)
        try {
            const payload = {
                name,
                type,
                subtype,
                description: description || t('session_form.desc_default') || 'Creado desde sesión',
                material: material,
                media_url: mediaUrl || photoUrl || null,
                tactical_board_data: tacticalBoardData,
                organization_id: organizationId,
                tags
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
            setTags([])
            setTagInput('')
            setTacticalBoardData(null)
        } catch (e: any) {
            alert(e.message)
        } finally {
            setLoading(false)
        }
    }

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
            <div className="bg-white dark:bg-zinc-900 w-full max-w-lg rounded-3xl shadow-2xl p-6 border border-white/20 max-h-[90vh] overflow-y-auto">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2 border-b border-border/50 pb-4">
                    <Dumbbell className="w-6 h-6 text-primary/50" /> Nuevo Ejercicio
                </h3>

                <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="label text-xs font-bold mb-1.5 block">Nombre Ejercicio <span className="text-red-500">*</span></label>
                            <input autoFocus value={name} onChange={e => setName(e.target.value)} className="input w-full bg-slate-50 dark:bg-zinc-800 border-border" placeholder="Ej: Sentadilla Búlgara" />
                        </div>
                        
                        <div className="col-span-2 relative">
                            <label className="label text-xs font-bold mb-1.5 block">Etiquetas (Opcional, Enter para añadir)</label>
                            <div className="min-h-10 w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2 flex flex-wrap gap-2 items-center focus-within:ring-2 focus-within:ring-primary/20">
                                {tags.map(tag => (
                                    <span key={tag} className="bg-primary/10 text-primary px-2 py-1 rounded-md text-xs font-bold flex items-center gap-1">
                                        {tag}
                                        <button type="button" onClick={() => setTags(tags.filter(t => t !== tag))} className="hover:text-red-500 transition-colors"><X className="w-3 h-3" /></button>
                                    </span>
                                ))}
                                <input
                                    type="text"
                                    value={tagInput}
                                    onChange={e => { setTagInput(e.target.value); setShowTagSuggestions(true); }}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter' || e.key === ',') {
                                            e.preventDefault()
                                            const newTag = tagInput.trim().toLowerCase()
                                            if (newTag && !tags.includes(newTag)) {
                                                setTags([...tags, newTag])
                                            }
                                            setTagInput('')
                                        }
                                    }}
                                    onFocus={() => setShowTagSuggestions(true)}
                                    onBlur={() => setTimeout(() => setShowTagSuggestions(false), 200)}
                                    className="flex-1 bg-transparent outline-none text-sm min-w-[120px]"
                                    placeholder="Ej. isquios, fuerza..."
                                />
                            </div>
                            {showTagSuggestions && existingTags.filter((t: string) => t.toLowerCase().includes(tagInput.toLowerCase()) && !tags.includes(t)).length > 0 && (
                                <div className="absolute z-50 w-full mt-1 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl shadow-lg max-h-40 overflow-y-auto custom-scrollbar">
                                    {existingTags.filter((t: string) => t.toLowerCase().includes(tagInput.toLowerCase()) && !tags.includes(t)).map((tag: string) => (
                                        <button
                                            key={tag}
                                            type="button"
                                            onClick={() => {
                                                setTags([...tags, tag])
                                                setTagInput('')
                                                setShowTagSuggestions(false)
                                            }}
                                            className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors"
                                        >
                                            {tag}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div>
                            <label className="label text-xs font-bold mb-1.5 block">Categoría</label>
                            <select
                                value={`${type}${subtype ? `:${subtype}` : ''}`}
                                onChange={e => {
                                    const [t, s] = e.target.value.split(':')
                                    setType(t)
                                    setSubtype(s || '')
                                }}
                                className="input w-full bg-slate-50 dark:bg-zinc-800 border-border"
                            >
                                {exerciseTypes.map((et) => (
                                    <option key={et.id} value={`${et.type_es}${et.subtype_es ? `:${et.subtype_es}` : ''}`}>
                                        {getTranslatedName(et, 'type')}{et.subtype_es ? ` - ${getTranslatedName(et, 'subtype')}` : ''}
                                    </option>
                                ))}
                                <option value="other">{t('session_form.other')}</option>
                            </select>
                        </div>

                        <div>
                            <label className="label text-xs font-bold mb-1.5 block">{t('session_form.material_label')}</label>
                            <input value={material} onChange={e => setMaterial(e.target.value)} className="input w-full bg-slate-50 dark:bg-zinc-800 border-border" placeholder={t('session_form.material_placeholder')} />
                        </div>

                        <div className="col-span-2">
                            <button
                                type="button"
                                onClick={() => setShowTactical(true)}
                                className="btn btn-sm bg-slate-800 text-white hover:bg-slate-700 flex items-center justify-center gap-2"
                            >
                                <PenTool className="w-4 h-4" />
                                {tacticalBoardData ? 'Editar Diseño Táctico' : 'Dibujar Tarea Interactivamente'}
                            </button>
                            {tacticalBoardData && (
                                <p className="text-[10px] text-green-600 font-medium mt-1">✓ Diseño táctico guardado</p>
                            )}
                        </div>

                        <div className="col-span-2">
                            <label className="text-xs font-bold mb-1.5 block opacity-60">{t('session_form.photo_video_file')}</label>
                            <div className="flex flex-col md:flex-row items-center gap-4 p-4 bg-slate-50 dark:bg-zinc-800 rounded-2xl border border-border">
                                <ImageUploader
                                    currentImage={photoUrl}
                                    onUploadComplete={setPhotoUrl}
                                    bucket="images"
                                    path="exercises"
                                    label={t('session_form.upload_media')}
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
                                    <div className="p-3 rounded-xl bg-primary/5 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/20">
                                        <p className="text-[9px] leading-relaxed text-primary dark:text-blue-300">
                                            {t('session_form.upload_media_desc')}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-span-2">
                            <label className="label text-xs font-bold mb-1.5 block">{t('session_form.desc_label')}</label>
                            <textarea value={description} onChange={e => setDescription(e.target.value)} className="input w-full h-20 resize-none bg-slate-50 dark:bg-zinc-800 border-border" placeholder={t('session_form.tech_details')} />
                        </div>
                    </div>

                    <div className="flex gap-3 pt-4 border-t border-border/50">
                        <button type="button" onClick={onClose} className="flex-1 btn btn-ghost hover:bg-slate-100 dark:hover:bg-zinc-800">{t('common.cancel')}</button>
                        <button type="button" onClick={handleSave} disabled={loading || !name} className="flex-1 btn btn-primary shadow-lg shadow-primary/50/20">
                            {loading ? t('common.saving') : t('session_form.create_btn')}
                        </button>
                    </div>
                </div>
            </div>
            {/* Tactical Board Modal for New Exercise inside Session */}
            <TacticalBoardModal
                isOpen={showTactical}
                onClose={() => setShowTactical(false)}
                initialData={typeof tacticalBoardData === 'string' ? tacticalBoardData : JSON.stringify(tacticalBoardData || [])}
                onSave={async (dataStr, imageBase64) => {
                    try {
                        const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
                        const buffer = Buffer.from(base64Data, 'base64');
                        const fileName = `tactical_${Date.now()}.png`;

                        const { data, error } = await supabase.storage
                            .from('images')
                            .upload(`exercises/${fileName}`, buffer, {
                                contentType: 'image/png'
                            });

                        if (error) throw error;
                        const { data: publicData } = supabase.storage.from('images').getPublicUrl(`exercises/${fileName}`);

                        setTacticalBoardData(JSON.parse(dataStr));
                        setPhotoUrl(publicData.publicUrl);
                        setShowTactical(false);
                    } catch (e: any) {
                        alert("Error guardando el diseño: " + e.message);
                    }
                }}
            />
        </div>
    )
}

// --- Components ---

function ExerciseHeader() {
    const { t } = useI18n()
    return (
        <div className="hidden lg:flex items-center gap-2 px-2 pb-1 text-[10px] font-black uppercase text-slate-400 tracking-wider text-center">
            {/* Espacio para el grip */}
            <div className="w-7"></div>
            <div className="flex-1 grid grid-cols-12 gap-2 items-center">
                <div className="col-span-1 text-left">{t('session_form.part_label')}</div>
                <div className="col-span-2 text-left">{t('session_form.category_label')}</div>
                <div className="col-span-3">{t('session_form.exercise_label')}</div>
                <div className="col-span-1">{t('session_form.sets_label')}</div>
                <div className="col-span-1">{t('session_form.reps_label')}</div>
                <div className="col-span-1">{t('session_form.kg_label')}</div>
                <div className="col-span-1">{t('session_form.duration_label')}</div>
                <div className="col-span-1">{t('session_form.rest_label')}</div>
                <div className="col-span-1" />
            </div>
        </div>
    )
}

function SortableExerciseRow(props: any) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: props.ex.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        ...(isDragging ? { zIndex: 10, position: 'relative' as const } : {})
    };

    return (
        <div ref={setNodeRef} style={style} className="flex items-center gap-2 focus-within:z-50 focus-within:relative">
            <div {...attributes} {...listeners} className="cursor-grab hover:text-primary transition-colors text-slate-400 flex items-center justify-center touch-none">
                <GripVertical className="w-5 h-5" />
            </div>
            <div className="flex-1">
                <ExerciseRow {...props} />
            </div>
        </div>
    );
}

function ExerciseRow({ ex, onUpdate, onRemove, library, onAddNew, type, exerciseTypes = [], getTranslatedName = () => '' }: {
    ex: Exercise,
    onUpdate: (field: keyof Exercise, val: any) => void,
    onRemove: () => void,
    library: any[],
    onAddNew: () => void,
    type: 'gym' | 'field',
    exerciseTypes?: any[],
    getTranslatedName?: (item: any, field?: string) => string
}) {
    const { t } = useI18n()
    return (
        <div className="grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-zinc-800/50 p-2 rounded-xl border border-slate-200 dark:border-zinc-700 group relative">
            {/* Parte Sesion */}
            <div className="col-span-12 lg:col-span-1">
                <select
                    value={ex.session_part || ''}
                    onChange={e => onUpdate('session_part', e.target.value)}
                    className="h-8 text-[9px] font-bold bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 rounded-lg px-2 w-full"
                >
                    <option value="">{t('session_form.part_placeholder')}</option>
                    {SESSION_PARTS.map(p => <option key={p} value={p}>{t(`session_form.parts.${p}` as any) || p}</option>)}
                </select>
            </div>

            {/* Tipo (Filtro) - NUEVO */}
            <div className="col-span-12 lg:col-span-2">
                <select
                    value={ex.category || ''}
                    onChange={e => onUpdate('category', e.target.value)}
                    className="h-8 text-[9px] font-bold bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 rounded-lg px-2 w-full text-primary"
                >
                    <option value="">{t('session_form.any_type')}</option>
                    {exerciseTypes.map((et) => (
                        <option key={et.id} value={`${et.type_es}${et.subtype_es ? `:${et.subtype_es}` : ''}`}>{getTranslatedName(et, 'type')}{et.subtype_es ? ` - ${getTranslatedName(et, 'subtype')}` : ''}</option>
                    ))}
                </select>
            </div>

            {/* Buscador de Ejercicio */}
            <div className="col-span-12 lg:col-span-3">
                <ExerciseInput
                    value={ex.name}
                    onChange={(val: string) => onUpdate('name', val)}
                    library={library}
                    category={ex.category}
                    onAddNew={onAddNew}
                    photoUrl={ex.photo_url}
                    mediaUrl={ex.media_url}
                    onSelect={(selected: any) => {
                        onUpdate('name', selected.name)
                        if (selected.photo_url) onUpdate('photo_url', selected.photo_url)
                        if (selected.media_url) onUpdate('media_url', selected.media_url)
                    }}
                />
            </div>

            {/* Parámetros */}
            <div className="col-span-2 lg:col-span-1">
                <input type="number" value={ex.sets} onChange={e => onUpdate('sets', parseInt(e.target.value) || 0)} className="h-8 w-full bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 rounded-lg text-center text-xs font-bold" placeholder="S" />
            </div>
            <div className="col-span-2 lg:col-span-1">
                <input type="text" value={ex.reps} onChange={e => onUpdate('reps', e.target.value)} className="h-8 w-full bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 rounded-lg text-center text-xs font-bold" placeholder="R" />
            </div>
            <div className="col-span-2 lg:col-span-1">
                <input type="text" value={ex.kg || ''} onChange={e => onUpdate('kg', e.target.value)} className="h-8 w-full bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 rounded-lg text-center text-xs font-bold" placeholder="Kg" />
            </div>
            <div className="col-span-2 lg:col-span-1">
                <input type="text" value={ex.duration || ''} onChange={e => onUpdate('duration', e.target.value)} className="h-8 w-full bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 rounded-lg text-center text-xs font-bold" placeholder={t('session_form.duration_label')} />
            </div>
            <div className="col-span-2 lg:col-span-1">
                <input type="text" value={ex.rest} onChange={e => onUpdate('rest', e.target.value)} className="h-8 w-full bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 rounded-lg text-center text-xs font-bold" placeholder="Rec" />
            </div>

            {/* Eliminar */}
            <div className="col-span-2 lg:col-span-1 flex justify-center lg:justify-end">
                <button type="button" onClick={onRemove} className="text-slate-400 hover:text-red-500 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    )
}

function ExerciseInput({ value, onChange, library, category, onAddNew, photoUrl, mediaUrl, onSelect }: any) {
    const { t } = useI18n()
    const [isOpen, setIsOpen] = useState(false)
    const [tagFilter, setTagFilter] = useState<string>('')
    const wrapperRef = useRef<HTMLDivElement>(null)

    const availableTags = useMemo(() => {
        const s = new Set<string>()
        library.forEach((e: any) => {
            if (Array.isArray(e.tags)) {
                e.tags.forEach((t: string) => s.add(t))
            }
        })
        return Array.from(s).sort()
    }, [library])

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }
        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [wrapperRef])

    const matchedEx = library.find((e: any) => e.name === value)

    // Filtrar por categoría si existe, además del texto
    const filteredLib = library.filter((e: any) => {
        const matchesText = e.name.toLowerCase().includes(value.toLowerCase())
        const [filterType, filterSubtype] = (category || '').split(':')

        const exerciseType = (e.type || '').trim().toLowerCase()
        const exerciseSubtype = (e.subtype || '').trim().toLowerCase()
        const targetType = (filterType || '').trim().toLowerCase()
        const targetSubtype = (filterSubtype || '').trim().toLowerCase()

        // Mapping for legacy/translated types/subtypes
        const commonMappings: { [key: string]: string[] } = {
            'fuerza': ['fuerza', 'strength'],
            'strength': ['fuerza', 'strength'],
            'movilidad': ['movilidad', 'mobility'],
            'mobility': ['movilidad', 'mobility'],
            'propiocepción': ['propiocepción', 'propiocepcion', 'proprioception'],
            'propiocepcion': ['propiocepción', 'propiocepcion', 'propiocepción'],
            'proprioception': ['propiocepción', 'propiocepcion', 'proprioception'],
            'técnica': ['técnica', 'tecnica', 'technical'],
            'tecnica': ['técnica', 'tecnica', 'technical'],
            'technical': ['técnica', 'tecnica', 'technical'],
            'cardio': ['cardio'],
            'estructural': ['estructural', 'structural'],
            'structural': ['estructural', 'structural'],
            'funcional': ['funcional', 'functional'],
            'functional': ['funcional', 'functional']
        }

        const typeMatches = exerciseType === targetType || (commonMappings[targetType] || []).includes(exerciseType)
        const subtypeMatches = !targetSubtype || exerciseSubtype === targetSubtype || (commonMappings[targetSubtype] || []).includes(exerciseSubtype)

        const matchesCategory = !targetType || (typeMatches && subtypeMatches)
        const matchesTags = tagFilter ? (Array.isArray(e.tags) && e.tags.includes(tagFilter)) : true
        
        return matchesText && matchesCategory && matchesTags
    }).slice(0, 100)

    return (
        <div className="relative flex-1" ref={wrapperRef}>
            <div className="relative">
                <input
                    type="text"
                    value={value}
                    onChange={e => { onChange(e.target.value); setIsOpen(true) }}
                    onFocus={() => setIsOpen(true)}
                    className="w-full h-8 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg px-3 text-xs font-medium focus:ring-2 focus:ring-primary/20 transition-all pr-12"
                    placeholder={t('session_form.choose_placeholder')}
                />
                <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                    {(photoUrl || mediaUrl || (matchedEx && (matchedEx.photo_url || matchedEx.media_url))) && (
                        <div className="group/preview relative cursor-help p-1 hover:bg-slate-100 dark:hover:bg-zinc-700 rounded">
                            <Eye className="w-3.5 h-3.5 text-primary/50" />
                            <div className="hidden group-hover/preview:block absolute bottom-full right-0 mb-3 w-40 aspect-video rounded-xl overflow-hidden border-2 border-white shadow-2xl z-50">
                                <ExerciseImage src={photoUrl || matchedEx?.photo_url || mediaUrl || matchedEx?.media_url} name={value} />
                            </div>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => setIsOpen(!isOpen)}
                        className={`p-1 hover:bg-slate-100 dark:hover:bg-zinc-700 rounded transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    >
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                </div>
            </div>

            {isOpen && (
                <div className="absolute z-[100] w-full min-w-[200px] mt-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl shadow-2xl max-h-72 overflow-hidden flex flex-col left-0 top-full">
                    {availableTags.length > 0 && (
                        <div className="p-2 border-b border-slate-100 dark:border-zinc-700 flex gap-2 overflow-x-auto custom-scrollbar shrink-0">
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setTagFilter(''); }}
                                className={`px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition-colors border ${!tagFilter ? 'bg-primary border-primary text-white' : 'bg-transparent border-slate-200 dark:border-zinc-700 text-muted-foreground hover:bg-slate-50 dark:hover:bg-zinc-800'}`}
                            >
                                Todas
                            </button>
                            {availableTags.map(tag => (
                                <button
                                    key={tag}
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setTagFilter(tag === tagFilter ? '' : tag); }}
                                    className={`px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition-colors border ${tagFilter === tag ? 'bg-primary border-primary text-white' : 'bg-transparent border-slate-200 dark:border-zinc-700 text-muted-foreground hover:bg-slate-50 dark:hover:bg-zinc-800'}`}
                                >
                                    {tag}
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="p-1 overflow-y-auto custom-scrollbar flex-1">
                        {filteredLib.length > 0 ? (
                            filteredLib.map((ex: any) => (
                                <button
                                    key={ex.id}
                                    type="button"
                                    onClick={() => {
                                        if (onSelect) onSelect(ex)
                                        else onChange(ex.name)
                                        setIsOpen(false)
                                    }}
                                    className="w-full text-left px-3 py-2 text-[11px] hover:bg-slate-50 dark:hover:bg-zinc-800 flex justify-between items-center transition-colors rounded-lg mb-0.5"
                                >
                                    <span className="font-bold">{ex.name}</span>
                                    <span className="text-[9px] opacity-40 uppercase">{ex.type}</span>
                                </button>
                            ))
                        ) : (
                            <div className="px-3 py-2 text-[10px] text-muted-foreground italic">{t('library.no_results')}</div>
                        )}
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onAddNew();
                                setIsOpen(false);
                            }}
                            className="w-full text-left px-3 py-3 text-xs text-primary dark:text-blue-400 bg-primary/5/50 dark:bg-blue-900/10 hover:bg-blue-100 dark:hover:bg-blue-900/30 font-bold border-t border-border flex items-center gap-2 rounded-b-xl sticky bottom-0 backdrop-blur-sm transition-all"
                        >
                            <Plus className="w-3 h-3" /> {t('session_form.create_new_exercise')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
