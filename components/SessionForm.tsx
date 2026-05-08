'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import {
    Plus, Trash2, Search, Check, User, Dumbbell, Tractor,
    Calendar, Clock, Target as TargetIcon, Target, Box, Activity, Eye, X, Users,
    Link, Bell, Info, ChevronDown, Weight, ChevronUp, FileText, Printer, TrendingUp, Zap, Flame, Heart,
    Link as LinkIcon, Image as ImageIcon, Copy, PenTool, ArrowLeft, ArrowRight, MoveUp, Shield,
    Gauge, GripVertical
} from 'lucide-react'
import TacticalBoardModal from '@/components/tactical-board/TacticalBoardModal'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import Image from 'next/image'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useTeamSelection } from '@/hooks/useTeamSelection'
import { EXERCISE_TYPES, FACILITIES, MATERIALS } from '@/lib/constants'
import SessionReport from './SessionReport'
import ExerciseImage from './ExerciseImage'
import ImageUploader from '@/components/shared/ImageUploader'
import { useMethodology } from '@/hooks/useMethodology'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import { startOfWeek, addDays, getDay, addWeeks, format } from 'date-fns'

const SESSION_PARTS = [
    'Calentamiento',
    'Parte Principal',
    'Circuito',
    'Complementario'
]

// --- Interfaces ---
interface Exercise {
    id: string
    name: string
    sets: number
    reps: string
    kg?: string
    duration?: string
    rest: string
    type: string
    category?: string // Para filtrado
    session_part?: string
    photo_url?: string
    media_url?: string
}

interface SessionFormProps {
    type: 'readaptation' | 'prevention'
    players: any[]
    activeInjuries: any[]
    exercises: any[] // From Library
    staff?: any[]
    onSuccess: () => void
    initialData?: any
    externalLoad?: any
    readOnly?: boolean
    wellness?: any[]
    methodologyData?: {
        phases: any[]
        exerciseTypes: any[]
        treatments: any[]
    }
}

export default function SessionForm({
    type,
    players,
    activeInjuries,
    exercises: libraryExercises = [],
    staff = [],
    onSuccess,
    initialData,
    externalLoad: propExternalLoad,
    readOnly = false,
    wellness = [],
    methodologyData
}: SessionFormProps) {
    const { t } = useI18n()
    const { phases, exerciseTypes, getTranslatedName } = useMethodology(methodologyData)
    const { organization, loading: orgLoading } = useCurrentOrganization()
    const [loading, setLoading] = useState(false)
    const [isNewExerciseModalOpen, setIsNewExerciseModalOpen] = useState(false)
    const [localLibrary, setLocalLibrary] = useState(libraryExercises)
    const [playerSearch, setPlayerSearch] = useState('')
    const [playersRpeLogs, setPlayersRpeLogs] = useState<any[]>([])
    const [gpsMaxValues, setGpsMaxValues] = useState<any>({ match: {} })
    const [isPreparingPrint, setIsPreparingPrint] = useState(false)
    const [externalLoad, setExternalLoad] = useState<any>(propExternalLoad || initialData?.external_load || null)

    // Recurrence / Scheduling State
    const [isScheduling, setIsScheduling] = useState(false)
    const [selectedWeekDays, setSelectedWeekDays] = useState<number[]>([]) // 0 = sun, 1 = mon...
    const [weeksDuration, setWeeksDuration] = useState(1)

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

    // Exercises
    const [gymExercises, setGymExercises] = useState<Exercise[]>(() =>
        Array.isArray(parsedExercises) ? parsedExercises.filter((e: any) => e.type === 'gym') : []
    )
    const [fieldExercises, setFieldExercises] = useState<Exercise[]>(() =>
        Array.isArray(parsedExercises) ? parsedExercises.filter((e: any) => e.type === 'field') : []
    )

    // Selection
    const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>(() => {
        if (!initialData) return [];
        return type === 'prevention' ? [initialData.player_id].filter(Boolean) : [];
    })
    const [selectedPlayerId, setSelectedPlayerId] = useState(() =>
        type === 'readaptation' ? initialData?.player_id || '' : ''
    )
    const [selectedInjuryId, setSelectedInjuryId] = useState(() =>
        type === 'readaptation' ? initialData?.injury_id || '' : ''
    )

    // Form Data
    const [formData, setFormData] = useState({
        session_date: initialData?.session_date?.split('T')[0] || new Date().toISOString().split('T')[0],
        session_time: initialData?.session_time || '10:00',
        session_number: initialData?.session_number || 1,
        microcycle: initialData?.microcycle || '',
        objective: initialData?.objective || '',
        work_type: initialData?.work_type || 'mixed', // Restricted to: gym, field, mixed
        phase: initialData?.phase || '',
        facility: initialData?.facility ? initialData.facility.split(', ').filter(Boolean) : [],
        material: initialData?.material ? initialData.material.split(', ').filter(Boolean) : [],
        duration_minutes: initialData?.duration_minutes || 60,
        rpe: initialData?.rpe ?? null,
        intensity: initialData?.intensity || 'medium',
        observations: initialData?.observations || '',
        staff_id: initialData?.staff_id || '',
        photo_url: initialData?.photo_url || '',
        session_type: type
    })

    const isGoalkeeper = useMemo(() => {
        const targetPid = type === 'readaptation' ? selectedPlayerId : (selectedPlayerIds.length === 1 ? selectedPlayerIds[0] : null);
        if (!targetPid) return false;
        const p = players.find(p => p.id === targetPid);
        const pos = p?.position?.toLowerCase() || '';
        return pos.includes('portero') || pos.includes('goalkeeper');
    }, [selectedPlayerId, selectedPlayerIds, players, type]);

    const [showReportPreview, setShowReportPreview] = useState(false)
    const [showBulkUpdateModal, setShowBulkUpdateModal] = useState(false)
    const [siblingIds, setSiblingIds] = useState<string[]>([])
    const [pendingNewPlayerIds, setPendingNewPlayerIds] = useState<string[]>([])

    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()
    const { selectedTeamId } = useTeamSelection()

    const handleDuplicate = () => {
        if (!initialData?.id) return
        router.push(`/sessions/new?copy_from=${initialData.id}`)
    }

    const handlePrintReport = () => {
        // Seguimos la estrategia del Reporte de Lesión (Standard de Oro):
        setIsPreparingPrint(true)
        setTimeout(() => {
            window.print()
            // Damos tiempo a la impresora a capturar el contenido antes de desmontar el portal
            setTimeout(() => setIsPreparingPrint(false), 2000)
        }, 800)
    }

    const handlePrint = () => {
        window.print()
    }

    // --- Load Initial Data --- (Keep as fallback for dynamic updates)
    useEffect(() => {
        const loadContext = async () => {
            if (initialData) {
                console.log('📡 SessionForm - Loading initialData:', initialData);
                if (type === 'readaptation') {
                    setSelectedPlayerId(initialData.player_id || '')
                    setSelectedInjuryId(initialData.injury_id || '')
                } else {
                    // Fetch siblings to see who else is in this group
                    const { data: siblings } = await supabase
                        .from('sessions')
                        .select('player_id')
                        .eq('session_date', initialData.session_date)
                        .eq('session_time', initialData.session_time)
                        .eq('session_type', 'prevention')
                        .eq('objective', initialData.objective)
                        .eq('organization_id', organizationId)

                    if (siblings && siblings.length > 0) {
                        const allPids = Array.from(new Set([
                            initialData.player_id,
                            ...siblings.map(s => s.player_id)
                        ].filter(Boolean)))
                        setSelectedPlayerIds(allPids)
                    } else {
                        setSelectedPlayerIds([initialData.player_id].filter(Boolean))
                    }
                }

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
                    photo_url: initialData.photo_url || '',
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
        }
        loadContext()
    }, [initialData, type, organizationId])

    useEffect(() => {
        setLocalLibrary(libraryExercises)
    }, [libraryExercises])


    const [showFacList, setShowFacList] = useState(false)
    const [showMatList, setShowMatList] = useState(false)

    // --- Computed Values ---
    const gymVolume = useMemo(() => {
        return gymExercises.reduce((total, ex) => {
            const sets = Number(ex.sets) || 0;
            const repMatch = (String(ex.reps || '')).match(/\d+/);
            const reps = repMatch ? Number(repMatch[0]) : 0;
            const kg = Number(ex.kg) || 0;
            return total + (sets * reps * kg);
        }, 0);
    }, [gymExercises]);

    useEffect(() => {
        const fetchRpeLogs = async () => {
            if (type === 'prevention' && selectedPlayerIds.length > 0) {
                // Paralelizamos las búsquedas de RPE
                const [rpeRes, sessionRes] = await Promise.all([
                    supabase
                        .from('rpe_logs')
                        .select('player_id, rpe_value')
                        .in('player_id', selectedPlayerIds)
                        .gte('created_at', `${formData.session_date}T00:00:00`)
                        .lte('created_at', `${formData.session_date}T23:59:59`),
                    supabase
                        .from('sessions')
                        .select('player_id, rpe')
                        .in('player_id', selectedPlayerIds)
                        .eq('session_date', formData.session_date)
                        .gt('rpe', 0)
                ])

                const combined = [
                    ...(rpeRes.data || []).map(l => ({ player_id: l.player_id, rpe_value: l.rpe_value })),
                    ...(sessionRes.data?.map(s => ({ player_id: s.player_id, rpe_value: s.rpe })) || [])
                ]

                const unique = combined.reduce((acc: any[], curr) => {
                    const exists = acc.find(a => a.player_id === curr.player_id)
                    if (!exists) acc.push(curr)
                    return acc
                }, [])

                setPlayersRpeLogs(unique)
            } else if (type === 'readaptation' && selectedPlayerId) {
                const { data } = await supabase
                    .from('sessions')
                    .select('rpe')
                    .eq('player_id', selectedPlayerId)
                    .eq('session_date', formData.session_date)
                    .eq('session_type', 'readaptation')
                    .maybeSingle()

                if (data?.rpe) setPlayersRpeLogs([{ player_id: selectedPlayerId, rpe_value: data.rpe }])
                else setPlayersRpeLogs([])
            }
        }
        
        // Fetch GPS Max Values if one player is selected
        const fetchGpsMax = async () => {
            const pid = type === 'readaptation' ? selectedPlayerId : (selectedPlayerIds.length === 1 ? selectedPlayerIds[0] : null)
            if (!pid) {
                setGpsMaxValues({ match: {} })
                return
            }
            const { data } = await supabase
                .from('external_load')
                .select('*')
                .eq('player_id', pid)
                .eq('session_type', 'match')

            if (data && data.length > 0) {
                const metrics = [
                    'total_distance', 'total_distance_min', 'hsr_total', 'hsr_21_24', 'hsr_24_28',
                    'hsr_plus_28', 'max_speed', 'player_load', 'hmld', 'accelerations',
                    'decelerations', 'red_zone', 'hr_max', 'hr_max_percent', 'running_imbalance'
                ]
                const maxes: any = {}
                metrics.forEach(m => {
                    const values = data.map(d => Number(d[m]) || 0)
                    maxes[m] = Math.max(...values)
                })
                setGpsMaxValues({ match: maxes })
            }
        }

        // Ejecutamos ambas en paralelo
        Promise.all([fetchRpeLogs(), fetchGpsMax()])
    }, [selectedPlayerIds, selectedPlayerId, formData.session_date, type])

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

    const getIntensityColor = (pct: number) => {
        if (pct >= 40 && pct <= 60) return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
        if ((pct > 20 && pct < 40) || (pct > 60 && pct < 80)) return 'text-orange-400 bg-orange-400/10 border-orange-400/20'
        return 'text-red-400 bg-red-400/10 border-red-400/20'
    }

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

        return (
            <div className="flex flex-col gap-1 w-full">
                <div className="flex items-center justify-between w-full">
                    <p className={`font-black text-slate-400 uppercase tracking-tighter truncate ${isSmall ? 'text-[8px]' : 'text-[9px]'}`}>{label}</p>
                    {pct !== null && (
                        <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full border border-white/5 ${getIntensityColor(pct)} shrink-0 shadow-sm leading-none`}>
                            {pct.toFixed(0)}%
                        </span>
                    )}
                </div>
                <p className={`${isSmall ? 'text-xs font-black' : 'text-lg font-black'} truncate leading-none`}>
                    {valNum.toFixed(key === 'total_distance' || key === 'player_load' ? 2 : (unit === 'km/h' || unit === 'm/min' || key === 'running_imbalance' ? 1 : 0))}
                    <span className={`${isSmall ? 'text-[8px]' : 'text-xs'} text-slate-500 ml-1 font-medium italic`}>{unit}</span>
                </p>
            </div>
        )
    }

    // Average RPE
    useEffect(() => {
        if (type === 'prevention' && playersRpeLogs.length > 0) {
            const sum = playersRpeLogs.reduce((acc, log) => acc + log.rpe_value, 0)
            const avg = Math.round(sum / playersRpeLogs.length)
            setFormData(prev => ({ ...prev, rpe: isNaN(avg) ? 0 : avg }))
        }
    }, [playersRpeLogs])

    const canEditRpeManually = () => {
        const today = new Date().toISOString().split('T')[0]
        return formData.session_date < today
    }

    const hasPlayerLoggedRpe = (playerId: string) => {
        return playersRpeLogs.some(log => log.player_id === playerId && log.rpe_value > 0)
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

    const handleDelete = async () => {
        if (!initialData?.id) return
        if (!confirm(t('session_form.confirm_delete'))) return

        setLoading(true)
        try {
            const { error } = await supabase.from('sessions').delete().eq('id', initialData.id)
            if (error) throw error
            router.refresh()
            onSuccess()
        } catch (error: any) {
            alert(t('session_form.error_delete') + error.message)
            setLoading(false)
        }
    }

    const togglePlayerSelection = (playerId: string) => {
        if (type === 'readaptation') {
            setSelectedPlayerId(playerId)
            setSelectedInjuryId('')
        } else {
            setSelectedPlayerIds(prev =>
                prev.includes(playerId)
                    ? prev.filter(id => id !== playerId)
                    : [...prev, playerId]
            )
        }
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
            category: '',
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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            // No validar jugador si estamos en medio de la creación de un ejercicio (evita error en pizarra táctica)
            if (!isNewExerciseModalOpen) {
                if (type === 'readaptation' && !selectedPlayerId) throw new Error(t('session_form.error_select_player'))
                if (type === 'prevention' && selectedPlayerIds.length === 0) throw new Error(t('session_form.error_select_players'))
            }

            // Combine exercises
            let finalExercises: Exercise[] = []
            if (formData.work_type === 'gym') finalExercises = gymExercises
            else if (formData.work_type === 'field') finalExercises = fieldExercises
            else finalExercises = [...gymExercises, ...fieldExercises]

            const commonData = {
                session_type: type,
                session_date: formData.session_date,
                session_time: formData.session_time,
                session_number: formData.session_number,
                microcycle: formData.microcycle,
                objective: formData.objective,
                work_type: formData.work_type,
                phase: formData.phase,
                facility: formData.facility.join(', '),
                material: formData.material.join(', '),
                duration_minutes: formData.duration_minutes,
                rpe: (typeof isScheduling !== 'undefined' && isScheduling) ? null : formData.rpe,
                observations: formData.observations,
                exercises: JSON.stringify(finalExercises),
                gym_volume: gymVolume,
                staff_id: formData.staff_id || null,
                photo_url: (typeof isScheduling !== 'undefined' && isScheduling) ? '' : formData.photo_url,
                team_id: selectedTeamId || null
            }

            // --- RECURRENCE / SCHEDULING ---
            if (!initialData?.id && isScheduling && selectedWeekDays.length > 0) {
                const startDate = new Date(formData.session_date)
                const targetDates: string[] = []
                const totalDays = weeksDuration * 7

                for (let i = 0; i < totalDays; i++) {
                    const d = addDays(startDate, i)
                    const dayOfWeek = getDay(d) // 0 (Sun) to 6 (Sat)
                    if (selectedWeekDays.includes(dayOfWeek)) {
                        targetDates.push(d.toISOString().split('T')[0])
                    }
                }

                if (targetDates.length === 0) throw new Error('No dates generated. Check your selection.')

                const playersToProcess = type === 'readaptation' ? [selectedPlayerId] : selectedPlayerIds
                const recordsToInsert: any[] = []

                for (const date of targetDates) {
                    for (const pid of playersToProcess) {
                        recordsToInsert.push({
                            ...commonData,
                            session_date: date,
                            player_id: pid,
                            injury_id: type === 'readaptation' ? (selectedInjuryId || null) : null,
                            organization_id: organizationId
                        })
                    }
                }

                if (recordsToInsert.length === 0) throw new Error('No sessions to create.')

                if (recordsToInsert.length > 20 && !confirm(`Vas a crear ${recordsToInsert.length} sesiones. ¿Estás seguro?`)) {
                    setLoading(false)
                    return
                }

                const { error } = await supabase.from('sessions').insert(recordsToInsert)
                if (error) throw error

                alert(`Se han programado ${recordsToInsert.length} sesiones correctamente.`)
                router.refresh()
                onSuccess()
                return
            }
            // -------------------------------

            if (initialData?.id) {
                // UPDATE
                if (!showBulkUpdateModal) {
                    // Check if this session has "siblings" created together
                    const { data: currentGroup } = await supabase
                        .from('sessions')
                        .select('id, player_id')
                        .eq('session_date', initialData.session_date)
                        .eq('session_time', initialData.session_time)
                        .eq('session_type', type)
                        .eq('objective', initialData.objective)
                        .eq('organization_id', organizationId)

                    const existingPlayerIds = currentGroup?.map(s => s.player_id) || []
                    const newPlayerIds = type === 'prevention' ? selectedPlayerIds.filter(pid => !existingPlayerIds.includes(pid)) : []
                    const siblings = currentGroup?.filter(s => s.id !== initialData.id) || []

                    if (siblings.length > 0) {
                        setSiblingIds(siblings.map(s => s.id))
                        setPendingNewPlayerIds(newPlayerIds)
                        setShowBulkUpdateModal(true)
                        setLoading(false)
                        return
                    }

                    // If no siblings but new players exist
                    if (newPlayerIds.length > 0) {
                        const newNames = players.filter(p => newPlayerIds.includes(p.id)).map(p => p.name).join(', ')
                        if (confirm(`Has añadido participantes nuevos (${newNames}). ¿Quieres crear sesiones para ellos?`)) {
                            const records = newPlayerIds.map(pid => ({
                                ...commonData,
                                player_id: pid,
                                injury_id: null,
                                organization_id: organizationId
                            }))
                            const { error: insErr } = await supabase.from('sessions').insert(records)
                            if (insErr) throw insErr
                        }
                    }
                }

                // If user chose current or no siblings found
                const { error } = await supabase
                    .from('sessions')
                    .update({
                        ...commonData,
                        player_id: initialData.player_id, // Keep original player
                        injury_id: initialData.injury_id // Keep original injury
                    })
                    .eq('id', initialData.id)
                if (error) throw error
            } else {
                // INSERT - Validar sesiones duplicadas
                if (type === 'prevention') {
                    // Verificar si ya existen sesiones para estos jugadores en esta fecha y hora
                    const { data: existingSessions } = await supabase
                        .from('sessions')
                        .select('player_id, session_time')
                        .in('player_id', selectedPlayerIds)
                        .eq('session_date', formData.session_date)
                        .eq('session_time', formData.session_time)
                        .eq('session_type', 'prevention')
                        .eq('organization_id', organizationId)

                    if (existingSessions && existingSessions.length > 0) {
                        const duplicatePlayers = existingSessions.map(s => {
                            const player = players.find(p => p.id === s.player_id)
                            return player?.name || 'Desconocido'
                        }).join(', ')

                        throw new Error(`Ya existe una sesión registrada para ${duplicatePlayers} el ${formData.session_date} a las ${formData.session_time}`)
                    }

                    const records = selectedPlayerIds.map(pid => ({
                        ...commonData,
                        player_id: pid,
                        injury_id: null,
                        organization_id: organizationId
                    }))
                    if (!organizationId) throw new Error('No organization found')
                    const { error } = await supabase.from('sessions').insert(records)
                    if (error) throw error
                } else {
                    // Readaptation - también validar duplicados
                    const { data: existingSessions } = await supabase
                        .from('sessions')
                        .select('id')
                        .eq('player_id', selectedPlayerId)
                        .eq('session_date', formData.session_date)
                        .eq('session_time', formData.session_time)
                        .eq('session_type', 'readaptation')
                        .eq('organization_id', organizationId)

                    if (existingSessions && existingSessions.length > 0) {
                        const player = players.find(p => p.id === selectedPlayerId)
                        throw new Error(t('session_form.error_duplicate') + (player?.name || ''))
                    }

                    if (!organizationId) throw new Error('No organization found')
                    const { error } = await supabase.from('sessions').insert({
                        ...commonData,
                        player_id: selectedPlayerId,
                        injury_id: selectedInjuryId || null,
                        organization_id: organizationId
                    })
                    if (error) throw error
                }
            }

            router.refresh()
            onSuccess()
        } catch (error: any) {
            alert('Error: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    const handleBulkUpdate = async (updateAll: boolean) => {
        setLoading(true)
        setShowBulkUpdateModal(false)

        try {
            // Re-calculate common data
            let finalExercises: Exercise[] = []
            if (formData.work_type === 'gym') finalExercises = gymExercises
            else if (formData.work_type === 'field') finalExercises = fieldExercises
            else finalExercises = [...gymExercises, ...fieldExercises]

            const commonData = {
                session_type: type,
                session_date: formData.session_date,
                session_time: formData.session_time,
                session_number: formData.session_number,
                microcycle: formData.microcycle,
                objective: formData.objective,
                work_type: formData.work_type,
                phase: formData.phase,
                facility: formData.facility.join(', '),
                material: formData.material.join(', '),
                duration_minutes: formData.duration_minutes,
                rpe: formData.rpe,
                observations: formData.observations,
                exercises: JSON.stringify(finalExercises),
                gym_volume: gymVolume,
                staff_id: formData.staff_id || null
            }

            if (updateAll) {
                // Update both current and siblings
                const idsToUpdate = [initialData.id, ...siblingIds]
                const { error } = await supabase
                    .from('sessions')
                    .update(commonData)
                    .in('id', idsToUpdate)
                if (error) throw error
            } else {
                // Update only current
                const { error } = await supabase
                    .from('sessions')
                    .update(commonData)
                    .eq('id', initialData.id)
                if (error) throw error
            }

            // Also check for pending new players
            if (pendingNewPlayerIds.length > 0) {
                const newNames = players.filter(p => pendingNewPlayerIds.includes(p.id)).map(p => p.name).join(', ')
                if (confirm(`Has añadido participantes nuevos (${newNames}). ¿Quieres crear sesiones para ellos?`)) {
                    const records = pendingNewPlayerIds.map(pid => ({
                        ...commonData,
                        player_id: pid,
                        injury_id: null,
                        organization_id: organizationId
                    }))
                    const { error: insErr } = await supabase.from('sessions').insert(records)
                    if (insErr) throw insErr
                }
            }

            setPendingNewPlayerIds([])
            router.refresh()
            onSuccess()
        } catch (error: any) {
            alert('Error updating: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    const filteredPlayers = players.filter(p => p.name.toLowerCase().includes(playerSearch.toLowerCase()))
    const showGym = formData.work_type === 'gym' || formData.work_type === 'mixed'
    const showField = formData.work_type === 'field' || formData.work_type === 'mixed'

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex items-center gap-4 px-2 mb-8">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20">
                    <Activity className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1">
                    <h2 className="text-3xl font-black tracking-tight">{initialData?.id ? t('session_form.edit_title') : t('session_form.new_title')}</h2>
                    <p className="text-sm text-muted-foreground">{t('session_form.config_desc')}</p>
                </div>
                {initialData?.id && (
                    <button
                        type="button"
                        onClick={handleDuplicate}
                        className="bg-white dark:bg-zinc-800 text-foreground border border-slate-200 dark:border-zinc-700 px-4 py-2 rounded-xl flex items-center gap-2 transition-all font-bold text-xs shadow-sm hover:shadow-md hover:scale-[1.02]"
                    >
                        <Copy className="w-3.5 h-3.5" />
                        Duplicar
                    </button>
                )}
            </div>

            <fieldset disabled={readOnly} className="space-y-6">
                {/* --- SECCIÓN 1: SELECCIÓN DE PARTICIPANTES --- */}
                <div
                    className={`card p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden text-white transition-colors duration-500 ${!phases.find(p => getTranslatedName(p) === formData.phase || p.name_es === formData.phase || p.name_en === formData.phase)?.color ? (type === 'prevention' ? 'bg-zinc-900 border-zinc-800' : 'bg-blue-900 border-blue-800') : ''}`}
                    style={{ backgroundColor: phases.find(p => getTranslatedName(p) === formData.phase || p.name_es === formData.phase || p.name_en === formData.phase)?.color }}
                >
                    <div className="absolute top-0 right-0 p-32 bg-white/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

                    <div className="relative z-10">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20">
                                <Users className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold tracking-tight">{t('session_form.participants_title')}</h3>
                                <p className="text-sm opacity-60">{t('session_form.participants_desc')}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {/* Buscador y Lista */}
                            <div className="space-y-4">
                                <div className="relative">
                                    <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                                    <input
                                        type="text"
                                        placeholder={t('session_form.search_placeholder')}
                                        className="w-full h-12 bg-white/10 border border-white/10 rounded-2xl pl-11 pr-4 text-sm focus:ring-2 focus:ring-white/20 transition-all"
                                        value={playerSearch}
                                        onChange={e => setPlayerSearch(e.target.value)}
                                    />
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[160px] overflow-y-auto custom-scrollbar p-1">
                                    {filteredPlayers.map(player => {
                                        const isSelected = type === 'readaptation'
                                            ? selectedPlayerId === player.id
                                            : selectedPlayerIds.includes(player.id)
                                        const missingRpe = type === 'prevention' && isSelected && !hasPlayerLoggedRpe(player.id)

                                        // Wellness logic
                                        const todayWellness = wellness.find(w => w.player_id === player.id)
                                        let wellnessScore = null
                                        let wellnessColorClass = 'bg-slate-100 text-slate-400'

                                        if (todayWellness) {
                                            const sleep = todayWellness.sleep_quality || 3
                                            const stress = 6 - (todayWellness.stress_level || 3)
                                            const fatigue = 6 - (todayWellness.fatigue_level || 3)
                                            const pain = 6 - (todayWellness.pain_level || 3)
                                            const mood = todayWellness.mood_level || 3
                                            const avg = (sleep + stress + fatigue + pain + mood) / 5
                                            wellnessScore = avg.toFixed(1)

                                            if (avg >= 4) wellnessColorClass = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                            else if (avg >= 3) wellnessColorClass = 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                                            else wellnessColorClass = 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                                        }

                                        return (
                                            <div
                                                key={player.id}
                                                onClick={() => togglePlayerSelection(player.id)}
                                                className={`
                                                    cursor-pointer rounded-xl border p-2 flex items-center gap-2 transition-all text-xs relative group/player
                                                    ${isSelected
                                                        ? 'bg-primary text-white border-primary/50 shadow-lg scale-[1.02] font-bold'
                                                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                                                    }
                                                `}
                                            >
                                                {/* Wellness Circle with Tooltip */}
                                                <div className="relative group/wellness shrink-0">
                                                    {todayWellness ? (
                                                        <div className={`w-5 h-5 rounded-lg flex items-center justify-center text-[8px] font-black border backdrop-blur-md ${wellnessColorClass}`}>
                                                            {wellnessScore}
                                                        </div>
                                                    ) : (
                                                        <div className="w-5 h-5 rounded-lg flex items-center justify-center bg-white/5 border border-white/10 text-white/20">
                                                            ?
                                                        </div>
                                                    )}

                                                    {todayWellness && (
                                                        <div className="absolute left-0 bottom-full mb-2 w-48 bg-zinc-900/95 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl p-3 text-[10px] opacity-0 group-hover/wellness:opacity-100 transition-all z-[100] pointer-events-none scale-90 group-hover/wellness:scale-100 origin-bottom-left duration-200">
                                                            <h4 className="font-black text-white mb-2 border-b border-white/5 pb-2 flex items-center gap-2 uppercase tracking-widest text-[8px]">
                                                                <Activity className="w-3 h-3 text-primary" />
                                                                Wellness
                                                            </h4>
                                                            <div className="space-y-2">
                                                                {[
                                                                    { label: t('players.card.sleep'), value: todayWellness.sleep_quality },
                                                                    { label: t('players.card.stress'), value: todayWellness.stress_level },
                                                                    { label: t('players.card.fatigue'), value: todayWellness.fatigue_level },
                                                                    { label: t('players.card.pain'), value: todayWellness.pain_level },
                                                                    { label: 'Humor', value: todayWellness.mood_level || 3 }
                                                                ].map((stat) => (
                                                                    <div key={stat.label} className="flex flex-col gap-1">
                                                                        <div className="flex justify-between items-center">
                                                                            <span className="text-white/40 font-black uppercase tracking-tighter text-[7px]">{stat.label}</span>
                                                                            <span className="font-black text-[7px] text-white">{stat.value}/5</span>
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
                                                    )}
                                                </div>

                                                <span className="truncate flex-1">{player.name}</span>
                                                {missingRpe && (
                                                    <div className="absolute -top-1 -right-1 bg-red-500 p-1 rounded-full animate-pulse border-2 border-white dark:border-zinc-900 shadow-sm z-20">
                                                        <Bell className="w-2.5 h-2.5 text-white fill-white" />
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>

                            {/* Selección y Extras */}
                            <div className="bg-black/20 rounded-3xl p-6 flex flex-col justify-center border border-white/5">
                                {type === 'readaptation' ? (
                                    <div className="space-y-4">
                                        <label className="text-[10px] uppercase font-bold tracking-widest opacity-60">{t('session_form.associate_injury')}</label>
                                        <select
                                            value={selectedInjuryId}
                                            onChange={e => setSelectedInjuryId(e.target.value)}
                                            className="w-full h-12 bg-white/10 border border-white/10 rounded-2xl px-4 text-sm font-bold focus:ring-2 focus:ring-white/20"
                                            disabled={!selectedPlayerId}
                                        >
                                            <option value="" className="text-foreground dark:bg-zinc-900">{t('session_form.no_injury')}</option>
                                            {activeInjuries.filter(i => i.player_id === selectedPlayerId).map(i => (
                                                <option key={i.id} value={i.id} className="text-foreground dark:bg-zinc-900">{i.diagnosis}</option>
                                            ))}
                                        </select>
                                    </div>
                                ) : (
                                    <div className="text-center">
                                        <div className="text-4xl font-black mb-1">{selectedPlayerIds.length}</div>
                                        <div className="text-[10px] uppercase font-bold tracking-widest opacity-60">{t('session_form.selected_players')}</div>
                                        {selectedPlayerIds.length > 0 && playersRpeLogs.length < selectedPlayerIds.length && (
                                            <p className="text-[10px] text-red-100 font-bold mt-2 animate-pulse flex items-center justify-center gap-1">
                                                <Bell className="w-3 h-3 fill-red-400" />
                                                {selectedPlayerIds.length - playersRpeLogs.length} {t('session_form.no_rpe')}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* --- GRID DE 4 TARJETAS --- */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
                    {/* TARJETA 1: Detalles Generales */}
                    <div className="lg:col-span-3 card bg-slate-100 dark:bg-zinc-900 p-5 flex flex-col gap-3 border border-slate-200 dark:border-zinc-800 rounded-[2rem] shadow-xl">
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">{t('session_form.general_data')}</label>
                            <Calendar className="w-3.5 h-3.5 text-primary opacity-50" />
                        </div>

                        <div className="space-y-3">
                            <input type="date" value={formData.session_date} onChange={e => setFormData({ ...formData, session_date: e.target.value })} className="input w-full bg-white dark:bg-zinc-800 border-slate-200 text-xs font-bold h-9 px-3 rounded-xl" />

                            <div className="grid grid-cols-2 gap-2">
                                <div className="relative">
                                    <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                                    <input type="time" value={formData.session_time} onChange={e => setFormData({ ...formData, session_time: e.target.value })} className="input text-xs w-full bg-white dark:bg-zinc-800 border-slate-200 h-9 pl-8 pr-2 rounded-xl" />
                                </div>
                                <div className="relative">
                                    <Activity className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                                    <input type="number" value={formData.duration_minutes || 0} onChange={e => setFormData({ ...formData, duration_minutes: parseInt(e.target.value) || 0 })} className="input text-xs w-full bg-white dark:bg-zinc-800 border-slate-200 h-9 pl-8 pr-2 rounded-xl font-bold" />
                                </div>
                            </div>

                            {type === 'readaptation' && (
                                <div className="grid grid-cols-2 gap-2">
                                    <input type="text" value={formData.microcycle} onChange={e => setFormData({ ...formData, microcycle: e.target.value })} className="input text-xs w-full bg-white dark:bg-zinc-800 border-slate-200 h-9 px-3 rounded-xl" placeholder={t('session_form.microcycle')} />
                                    <input type="number" value={formData.session_number || 0} onChange={e => setFormData({ ...formData, session_number: parseInt(e.target.value) || 0 })} className="input text-xs w-full bg-white dark:bg-zinc-800 border-slate-200 h-9 px-3 rounded-xl text-center font-bold" placeholder={t('session_form.session_no')} />
                                </div>
                            )}

                            <div className="pt-2 border-t border-black/5 dark:border-white/5">
                                <label className="text-[9px] text-muted-foreground block mb-1 uppercase font-bold tracking-wider">{t('session_form.responsible')}</label>
                                <select
                                    value={formData.staff_id}
                                    onChange={e => setFormData({ ...formData, staff_id: e.target.value })}
                                    className="input text-xs w-full bg-white dark:bg-zinc-800 border-slate-200 h-9 px-2 rounded-xl font-bold"
                                >
                                    <option value="">{t('session_form.select_physio')}</option>
                                    {staff.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
                                </select>
                            </div>

                            {/* Scheduling UI */}
                            <div className="pt-2 border-t border-black/5 dark:border-white/5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-[9px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1.5 cursor-pointer" onClick={() => !initialData?.id && setIsScheduling(!isScheduling)}>
                                        <Calendar className="w-3 h-3" />
                                        Programar / Recurrencia
                                    </label>
                                    <button
                                        type="button"
                                        disabled={!!initialData?.id}
                                        onClick={() => setIsScheduling(!isScheduling)}
                                        className={`w-9 h-5 rounded-full relative transition-colors ${isScheduling ? 'bg-primary' : 'bg-slate-200 dark:bg-zinc-700'} ${initialData?.id ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                                    >
                                        <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-all duration-300 ${isScheduling ? 'translate-x-4 ml-auto right-0.5' : 'left-0.5'}`} style={{ left: isScheduling ? 'auto' : '2px', right: isScheduling ? '2px' : 'auto' }} />
                                    </button>
                                </div>

                                {isScheduling && (
                                    <div className="bg-slate-50 dark:bg-zinc-800/50 rounded-xl p-3 space-y-4 border border-slate-200 dark:border-zinc-700/50 animate-in fade-in slide-in-from-top-2">
                                        <div className="space-y-1.5">
                                            <label className="text-[9px] font-bold uppercase text-muted-foreground">Frecuencia Semanal</label>
                                            <div className="flex justify-between gap-1">
                                                {['D', 'L', 'M', 'X', 'J', 'V', 'S'].map((day, idx) => {
                                                    const dayValue = idx; // 0=Domingo
                                                    const isSelected = selectedWeekDays.includes(dayValue);
                                                    return (
                                                        <button
                                                            key={dayValue}
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedWeekDays(prev =>
                                                                    prev.includes(dayValue) ? prev.filter(d => d !== dayValue) : [...prev, dayValue]
                                                                )
                                                            }}
                                                            className={`w-7 h-7 rounded-full text-[10px] font-bold transition-all ${isSelected ? 'bg-primary text-white shadow-md scale-110' : 'bg-white dark:bg-zinc-700 text-muted-foreground border border-slate-200 dark:border-zinc-600 hover:bg-slate-100'}`}
                                                        >
                                                            {day}
                                                        </button>
                                                    )
                                                })}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[9px] font-bold uppercase text-muted-foreground">Duración</label>
                                                <span className="text-xs font-black bg-primary/10 text-primary px-2 py-0.5 rounded-md">{weeksDuration} {weeksDuration === 1 ? 'Semana' : 'Semanas'}</span>
                                            </div>
                                            <input
                                                type="range"
                                                min="1"
                                                max="12"
                                                step="1"
                                                value={weeksDuration || 1}
                                                onChange={(e) => setWeeksDuration(parseInt(e.target.value) || 1)}
                                                className="w-full accent-primary h-2 bg-slate-200 dark:bg-zinc-700 rounded-lg appearance-none cursor-pointer"
                                            />
                                        </div>

                                        <div className="text-[9px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-2 rounded-lg border border-amber-100 dark:border-amber-800/30 flex gap-2 items-start leading-tight">
                                            <Info className="w-3 h-3 mt-0.5 shrink-0" />
                                            <p>Se crearán múltiples sesiones automáticamente según el patrón seleccionado.</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* TARJETA 2: Objetivos y Carga */}
                    <div className="lg:col-span-3 card bg-slate-100 dark:bg-zinc-900 p-5 flex flex-col border border-slate-200 dark:border-zinc-800 rounded-[2rem] shadow-xl">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-3 block">{type === 'prevention' ? t('session_form.objectives_intensity') : t('session_form.objectives_phase')}</label>
                        {type === 'prevention' ? (
                            <div className="space-y-3">
                                <select
                                    value={formData.objective}
                                    onChange={e => setFormData({ ...formData, objective: e.target.value })}
                                    className="input w-full bg-white dark:bg-zinc-800 border-slate-200 rounded-xl px-3 h-10 text-sm font-bold"
                                >
                                    <option value="">{t('session_form.select_objective')}</option>
                                    {exerciseTypes.map((et) => {
                                        const label = et.subtype_es
                                            ? `${getTranslatedName(et, 'type')} - ${getTranslatedName(et, 'subtype')}`
                                            : getTranslatedName(et, 'type');
                                        const value = et.subtype_es || et.type_es;
                                        return (
                                            <option key={et.id} value={value}>{label}</option>
                                        );
                                    })}
                                </select>
                                <textarea
                                    value={formData.observations}
                                    onChange={e => setFormData({ ...formData, observations: e.target.value })}
                                    className="w-full bg-white dark:bg-zinc-800 border-slate-200 rounded-xl p-3 text-xs min-h-[60px] resize-none focus:ring-2 focus:ring-primary/20 transition-all"
                                    placeholder={t('session_form.observations_placeholder')}
                                />
                            </div>
                        ) : (
                            <div className="space-y-3 flex-1 flex flex-col">
                                <textarea
                                    value={formData.objective}
                                    onChange={e => setFormData({ ...formData, objective: e.target.value })}
                                    className="w-full bg-white dark:bg-zinc-800 border-slate-200 rounded-xl p-3 text-xs min-h-[60px] resize-none focus:ring-2 focus:ring-primary/20 transition-all"
                                    placeholder={t('session_form.objective_placeholder')}
                                />
                                <textarea
                                    value={formData.observations}
                                    onChange={e => setFormData({ ...formData, observations: e.target.value })}
                                    className="w-full bg-white dark:bg-zinc-800 border-slate-200 rounded-xl p-3 text-xs flex-1 min-h-[60px] resize-none focus:ring-2 focus:ring-primary/20 transition-all"
                                    placeholder={t('session_form.tech_observations')}
                                />
                            </div>
                        )}

                        <div className="space-y-4">
                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[9px] uppercase font-black text-muted-foreground ml-1 flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            <span>{t('session_form.rpe_label')} {type === 'prevention' && t('session_form.rpe_auto')}</span>
                                            {formData.rpe === null && (
                                                <div className="animate-bounce">
                                                    <Bell className="w-3 h-3 text-red-500 fill-red-500/10" />
                                                </div>
                                            )}
                                        </div>
                                        {formData.rpe !== null && formData.rpe > 0 && (
                                            <span className={`px-2 py-0.5 rounded-full text-[8px] text-white font-bold ${formData.rpe <= 3 ? 'bg-emerald-500' :
                                                formData.rpe <= 7 ? 'bg-amber-500' : 'bg-red-500'
                                                }`}>
                                                {formData.rpe <= 3 ? t('session_form.rpe_low') : formData.rpe <= 7 ? t('session_form.rpe_medium') : t('session_form.rpe_high')}
                                            </span>
                                        )}
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        max="10"
                                        value={formData.rpe ?? ''}
                                        onChange={e => setFormData({ ...formData, rpe: Math.min(10, Math.max(0, parseInt(e.target.value) || 0)) })}
                                        className={`w-full h-16 text-3xl text-center rounded-2xl border-4 font-black transition-all ${formData.rpe === null ? 'bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700' :
                                            formData.rpe <= 3 ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-600' :
                                                formData.rpe <= 7 ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-600' :
                                                    'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-600'
                                            } ${type === 'prevention' && !canEditRpeManually() ? 'opacity-90 cursor-not-allowed' : ''}`}
                                        readOnly={type === 'prevention' && !canEditRpeManually()}
                                    />
                                </div>

                                <div className="bg-slate-200/50 dark:bg-zinc-800/50 rounded-2xl p-4 border border-black/5 dark:border-white/5 flex items-center justify-between">
                                    <div className="flex flex-col">
                                        <span className="text-[9px] font-black uppercase text-muted-foreground">{t('session_form.internal_load')}</span>
                                        <span className="text-[8px] text-muted-foreground/60">(RPE x MIN)</span>
                                    </div>
                                    <div className="text-2xl font-black text-primary">
                                        {(formData.rpe || 0) * formData.duration_minutes}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* TARJETA 3: Recursos (Instalación/Material) - REDISEÑADO */}
                    <div className="lg:col-span-3 space-y-4 flex flex-col">
                        <div className="card bg-slate-100 dark:bg-zinc-900 overflow-hidden flex flex-col border border-slate-200 dark:border-zinc-800 rounded-[2rem] shadow-xl">
                            <div className="bg-slate-200/50 dark:bg-zinc-800/50 p-3 border-b border-border/50 font-bold text-[10px] flex items-center justify-between uppercase tracking-wider">
                                <div className="flex items-center gap-2">
                                    <Box className="w-3 h-3 text-primary" /> {t('session_form.resources')}
                                </div>
                                <div className="flex gap-1">
                                    {formData.facility.length + formData.material.length > 0 && (
                                        <span className="bg-primary/20 text-primary text-[8px] px-1.5 py-0.5 rounded-full">
                                            {formData.facility.length + formData.material.length}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="p-4 space-y-4">
                                {/* Instalación */}
                                <div>
                                    <button
                                        type="button"
                                        onClick={() => setShowFacList(!showFacList)}
                                        className="w-full flex items-center justify-between text-[8px] uppercase font-black text-muted-foreground mb-2 group"
                                    >
                                        <span>{t('session_form.facility')}</span>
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
                                            )) : <span className="text-[9px] text-muted-foreground italic opacity-50">{t('session_form.no_facility')}</span>}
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
                                        <span>{t('session_form.material')}</span>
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
                                            )) : <span className="text-[9px] text-muted-foreground italic opacity-50">{t('session_form.no_material')}</span>}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* TARJETA INFERIOR: Volumen de Carga (Gimnasio) */}
                        {gymExercises.length > 0 && (
                            <div className="card bg-gradient-to-br from-primary to-primary p-5 border-none rounded-[2rem] shadow-xl text-white relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-12 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none group-hover:scale-125 transition-transform duration-500"></div>
                                <div className="relative z-10 flex flex-col h-full justify-between">
                                    <div className="flex items-center gap-2 mb-4">
                                        <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center border border-white/30">
                                            <Weight className="w-4 h-4 text-white" />
                                        </div>
                                        <div>
                                            <h4 className="text-[10px] font-black uppercase tracking-widest opacity-80">{t('session_form.gym_volume')}</h4>
                                            <p className="text-[8px] opacity-60 italic">{t('session_form.total_load')}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-baseline gap-2">
                                        <span className="text-4xl font-black">{gymVolume.toLocaleString()}</span>
                                        <span className="text-xs font-bold opacity-60 uppercase tracking-widest">kg</span>
                                    </div>
                                    <div className="mt-4 pt-4 border-t border-white/10 flex justify-between items-center text-[9px] font-bold uppercase tracking-widest opacity-80">
                                        <span>{gymExercises.length} {t('session_form.exercises_count')}</span>
                                        <span>{t('session_form.based_on')}</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* TARJETA 4: Tipo de Trabajo y Fase */}
                    <div className="lg:col-span-3 card bg-slate-100 dark:bg-zinc-900 p-5 flex flex-col border border-slate-200 dark:border-zinc-800 rounded-[2rem] shadow-xl">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-4 block">{t('session_form.critical_config')}</label>

                        <div className="space-y-5">
                            <div className="space-y-2">
                                <label className="text-[9px] uppercase font-bold text-primary ml-1 flex items-center gap-1">
                                    <Activity className="w-3 h-3" /> {t('session_form.work_env')}
                                </label>
                                <select
                                    value={formData.work_type}
                                    onChange={e => setFormData({ ...formData, work_type: e.target.value })}
                                    className="input w-full h-10 text-xs font-bold bg-white dark:bg-zinc-800 border-slate-200 rounded-xl shadow-sm"
                                >
                                    <option value="gym">Gimnasio</option>
                                    <option value="field">Campo</option>
                                    <option value="mixed">Mixta</option>
                                </select>
                            </div>

                            {type === 'readaptation' && (
                                <div className="space-y-2">
                                    <label className="text-[9px] uppercase font-bold text-emerald-600 ml-1 flex items-center gap-1">
                                        <Target className="w-3 h-3" /> {t('session_form.session_phase')}
                                    </label>
                                    <select
                                        value={formData.phase}
                                        onChange={e => setFormData({ ...formData, phase: e.target.value })}
                                        className="input w-full h-10 text-xs font-bold bg-white dark:bg-zinc-800 border-slate-200 rounded-xl shadow-sm"
                                    >
                                        <option value="">{t('session_form.phase_select') || 'No definida'}</option>
                                        {phases.map(p => (
                                            <option key={p.id} value={getTranslatedName(p)} className="text-foreground dark:bg-zinc-900">
                                                {getTranslatedName(p)}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>

                        <div className="mt-auto pt-4 flex gap-2">
                            <div className="flex-1 bg-primary/5 rounded-xl p-2 text-center border border-primary/10">
                                <span className="text-[9px] text-primary font-bold uppercase block">{t('session_form.type')}</span>
                                <span className="text-xs font-black">{formData.work_type === 'gym' ? t('session_form.work_gym').toUpperCase() : formData.work_type === 'field' ? t('session_form.work_field').toUpperCase() : t('session_form.work_mixed').toUpperCase()}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* --- SECCIÓN DE EJERCICIOS --- */}
                <div className="lg:col-span-9 space-y-6">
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

                    <div className="space-y-3">
                        {/* Ejercicios de Gimnasio */}
                        {showGym && gymExercises.length > 0 && (
                            <div className="card bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-sm z-30">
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
                            <div className="card bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-sm z-20">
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
                                {t('session_form.no_exercises')}
                            </div>
                        )}
                    </div>
                </div>

                {/* --- RENDIMIENTO EXTERNO (GPS) --- */}
                {externalLoad && (
                    <div className="card bg-slate-900 border-slate-800 p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden text-white mt-8">
                        {/* Decorative background element */}
                        <div className="absolute top-0 right-0 p-32 bg-primary/50/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>

                        <div className="relative z-10 flex flex-col md:flex-row items-start gap-8">
                            {/* Left Summary Box */}
                            <div className="w-full md:w-1/3 space-y-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 bg-primary/20 rounded-2xl border border-primary/50/30">
                                        <Activity className="w-6 h-6 text-blue-400" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-black uppercase tracking-tight">
                                            {t('report.external_load_gps')}
                                            {externalLoad.session_label && (
                                                <span className={`ml-2 px-3 py-1 ${getLabelColor(externalLoad.session_label)} text-[10px] rounded-full align-middle font-bold`}>
                                                    {externalLoad.session_label}
                                                </span>
                                            )}
                                        </h3>
                                        <div className="flex items-center gap-2 mt-1">
                                            <p className="text-slate-400 text-xs italic">{t('report.auto_sync')}</p>
                                            {externalLoad.matched_automatically && (
                                                <div className="flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 rounded-full">
                                                    <LinkIcon className="w-3 h-3 text-emerald-400" />
                                                    <span className="text-[9px] font-black text-emerald-300 uppercase tracking-wide">
                                                        {t('common.linked')} {externalLoad.match_confidence ? `(${Math.round(externalLoad.match_confidence)}%)` : ''}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-slate-800/40 p-4 rounded-3xl border border-slate-700/40">
                                        {renderMetricWithPct(t('report.total_volume'), externalLoad.total_distance, 'm', 'total_distance')}
                                    </div>
                                    <div className="bg-slate-800/40 p-4 rounded-3xl border border-slate-700/40">
                                        {renderMetricWithPct(t('report.player_load'), externalLoad.player_load, 'ua', 'player_load')}
                                    </div>
                                </div>
                            </div>

                            {/* Right Detailed Metrics */}
                            <div className="flex-1 w-full space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm space-y-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Zap className="w-4 h-4 text-yellow-400" />
                                            <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">{t('report.intensity')}</span>
                                        </div>
                                        <div className="space-y-4">
                                            {renderMetricWithPct(t('report.dist_min'), externalLoad.total_distance_min, 'm/min', 'total_distance_min')}
                                            {renderMetricWithPct(t('report.max_speed'), externalLoad.max_speed, 'km/h', 'max_speed')}
                                        </div>
                                    </div>

                                    <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm space-y-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Flame className="w-4 h-4 text-orange-500" />
                                            <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">{t('report.hsr')}</span>
                                        </div>
                                        <div className="space-y-4">
                                            {renderMetricWithPct(t('report.hsr_total'), externalLoad.hsr_total, 'm', 'hsr_total')}
                                            <div className="grid grid-cols-3 gap-2">
                                                <div className="bg-slate-900/40 p-2 rounded-xl text-center">
                                                    <p className="text-[8px] font-black opacity-40 uppercase">21-24</p>
                                                    <p className="text-sm font-black">{externalLoad.hsr_21_24}</p>
                                                </div>
                                                <div className="bg-slate-900/40 p-2 rounded-xl text-center">
                                                    <p className="text-[8px] font-black opacity-40 uppercase">24-28</p>
                                                    <p className="text-sm font-black">{externalLoad.hsr_24_28}</p>
                                                </div>
                                                <div className="bg-slate-900/40 p-2 rounded-xl text-center">
                                                    <p className="text-[8px] font-black opacity-40 uppercase">+28</p>
                                                    <p className="text-sm font-black">{externalLoad.hsr_plus_28}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm space-y-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <TargetIcon className="w-4 h-4 text-purple-400" />
                                            <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">{t('report.neuromuscular')}</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                {renderMetricWithPct(t('report.acc_plus_3'), externalLoad.accelerations, '', 'accelerations')}
                                            </div>
                                            <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30">
                                                {renderMetricWithPct(t('report.dcc_plus_3'), externalLoad.decelerations, '', 'decelerations')}
                                            </div>
                                            <div className="bg-slate-900/40 p-3 rounded-2xl border border-slate-700/30 col-span-2">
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
                                                    {renderMetricWithPct(t('report.hr_max'), externalLoad.hr_max, 'bpm', 'hr_max')}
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

                                {isGoalkeeper && (
                                    <div className="mt-6 pt-6 border-t border-slate-800/50">
                                        <div className="flex items-center gap-2 mb-6">
                                            <Shield className="w-5 h-5 text-emerald-400" />
                                            <h4 className="text-sm font-black uppercase tracking-widest text-emerald-400">{t('load.gk_metrics')}</h4>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                            {/* Dives Summary */}
                                            <div className="bg-slate-800/40 rounded-3xl p-5 border border-emerald-500/20 backdrop-blur-sm">
                                                <p className="text-[10px] font-black opacity-40 uppercase mb-3">{t('load.dive_count')}</p>
                                                <p className="text-3xl font-black mb-4">{externalLoad.dive_count || 0}</p>
                                                <div className="grid grid-cols-3 gap-2">
                                                    <div className="bg-slate-900/40 p-2 rounded-xl text-center">
                                                        <ArrowLeft className="w-3 h-3 mx-auto mb-1 opacity-40" />
                                                        <p className="text-[8px] font-black opacity-40 uppercase">L</p>
                                                        <p className="text-xs font-black">{externalLoad.dive_left_count || 0}</p>
                                                    </div>
                                                    <div className="bg-slate-900/40 p-2 rounded-xl text-center">
                                                        <div className="w-3 h-3 mx-auto mb-1 border-2 border-dashed border-white/20 rounded-sm"></div>
                                                        <p className="text-[8px] font-black opacity-40 uppercase">C</p>
                                                        <p className="text-xs font-black">{externalLoad.dive_center_count || 0}</p>
                                                    </div>
                                                    <div className="bg-slate-900/40 p-2 rounded-xl text-center">
                                                        <ArrowRight className="w-3 h-3 mx-auto mb-1 opacity-40" />
                                                        <p className="text-[8px] font-black opacity-40 uppercase">R</p>
                                                        <p className="text-xs font-black">{externalLoad.dive_right_count || 0}</p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Dive Load */}
                                            <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm">
                                                <div className="flex items-center justify-between mb-4">
                                                    <p className="text-[10px] font-black opacity-40 uppercase">Dive Load</p>
                                                </div>
                                                <div className="space-y-3">
                                                    <div className="flex justify-between items-center bg-slate-900/40 p-2 rounded-xl">
                                                        <span className="text-[9px] font-black opacity-40">LEFT</span>
                                                        <span className="text-sm font-black text-blue-400">{Math.round(externalLoad.dive_load_left || 0)}</span>
                                                    </div>
                                                    <div className="flex justify-between items-center bg-slate-900/40 p-2 rounded-xl">
                                                        <span className="text-[9px] font-black opacity-40">CENTER</span>
                                                        <span className="text-sm font-black text-slate-300">{Math.round(externalLoad.dive_load_center || 0)}</span>
                                                    </div>
                                                    <div className="flex justify-between items-center bg-slate-900/40 p-2 rounded-xl">
                                                        <span className="text-[9px] font-black opacity-40">RIGHT</span>
                                                        <span className="text-sm font-black text-blue-400">{Math.round(externalLoad.dive_load_right || 0)}</span>
                                                    </div>
                                                    <div className="flex justify-between items-center bg-slate-100/5 p-2 rounded-xl border border-white/5">
                                                        <span className="text-[9px] font-black opacity-40">CARGA / MIN</span>
                                                        <span className="text-sm font-black text-blue-300">{externalLoad.dive_load_min || 0}</span>
                                                    </div>
                                                    <div className="flex justify-between items-center bg-slate-100/5 p-2 rounded-xl border border-white/5">
                                                        <span className="text-[9px] font-black opacity-40">TIEMPO PIES (s)</span>
                                                        <span className="text-sm font-black text-rose-300">{externalLoad.avg_time_to_feet || 0}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* High Intensity Impacts & Jumps */}
                                            <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm">
                                                <p className="text-[10px] font-black opacity-40 uppercase mb-4">Impacts & Jumps</p>
                                                <div className="space-y-4">
                                                    <div>
                                                        <div className="flex justify-between text-[8px] font-black opacity-40 mb-1">
                                                            <span>HI IMPACTS (L/R)</span>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <div className="flex-1 bg-red-500/10 border border-red-500/20 p-2 rounded-xl text-center">
                                                                <span className="text-xs font-black text-red-400">{externalLoad.impact_dive_load_left_high || 0}</span>
                                                            </div>
                                                            <div className="flex-1 bg-red-500/10 border border-red-500/20 p-2 rounded-xl text-center">
                                                                <span className="text-xs font-black text-red-400">{externalLoad.impact_dive_load_right_high || 0}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center justify-between pt-2 border-t border-slate-700/50">
                                                        <div className="flex items-center gap-2">
                                                            <MoveUp className="w-3 h-3 text-emerald-400" />
                                                            <span className="text-[9px] font-black opacity-40">{t('load.total_jumps')}</span>
                                                        </div>
                                                        <span className="text-sm font-black">{externalLoad.total_jumps || 0}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[9px] font-black opacity-40 ml-5">{t('load.ima_jump_count_high')}</span>
                                                        <span className="text-sm font-black text-emerald-400">{externalLoad.ima_jump_count_high || 0}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Efforts & Gen 2 */}
                                            <div className="bg-slate-800/40 rounded-3xl p-5 border border-slate-700/40 backdrop-blur-sm">
                                                <p className="text-[10px] font-black opacity-40 uppercase mb-4">Specific Efforts</p>
                                                <div className="space-y-3">
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-[9px] font-black opacity-40">{t('load.accel_b1_avg_efforts')}</span>
                                                        <span className="text-sm font-black">{externalLoad.accel_b1_avg_efforts || 0}</span>
                                                    </div>
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-[9px] font-black opacity-40">{t('load.decel_b1_avg_efforts')}</span>
                                                        <span className="text-sm font-black">{externalLoad.decel_b1_avg_efforts || 0}</span>
                                                    </div>
                                                    <div className="pt-2 border-t border-slate-700/50 flex justify-between items-center">
                                                        <span className="text-[9px] font-black opacity-40">{t('load.accel_decel_efforts')}</span>
                                                        <span className="text-lg font-black text-yellow-400">{externalLoad.accel_decel_efforts || 0}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </fieldset>

            {/* BOTÓN FINAL - Botones de Acción al final del formulario */}
            {
                !readOnly && (
                    <div className="flex flex-col md:flex-row items-center justify-end gap-4 pt-12 border-t border-border mt-12 pb-24">
                        <button
                            type="button"
                            onClick={() => setShowReportPreview(true)}
                            className="w-full md:w-auto flex items-center justify-center gap-3 bg-slate-100 hover:bg-slate-200 text-slate-700 px-8 py-5 h-16 rounded-2xl transition-all border border-slate-200 font-black text-lg group hover:scale-[1.05] active:scale-95"
                        >
                            <FileText className="w-6 h-6 text-primary/50" />
                            <span>{t('sessions.preview_title') || 'VISTA PREVIA'}</span>
                        </button>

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
                                    <span>{initialData?.id ? t('session_form.save_changes') : (type === 'prevention' ? `${t('session_form.register_session')} (${selectedPlayerIds.length})` : t('session_form.finish_report'))}</span>
                                </>
                            )}
                        </button>
                    </div>
                )
            }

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
                                <h3 className="text-white font-bold">{t('sessions.preview_title') || 'Vista Previa del Informe'}</h3>
                                <p className="text-white/50 text-xs uppercase tracking-widest font-bold">Formato A4 Profesional</p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={handlePrint}
                                className="flex items-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 text-white rounded-2xl transition-all text-sm font-bold border border-white/5"
                            >
                                <Printer className="w-4 h-4" />
                                {t('common.print')}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowReportPreview(false)}
                                className="p-3 bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white rounded-2xl transition-all"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                    </div>

                    <div className="max-w-4xl mx-auto w-full flex flex-col items-center gap-6 overflow-hidden flex-1 no-scrollbar">
                        {/* Summary Button (Mobile Sticky Style) */}
                        <div className="w-full flex justify-center sticky top-0 z-10 px-4">
                            <div className="bg-white/90 backdrop-blur shadow-2xl rounded-2xl p-2 flex gap-2 border border-slate-200">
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
                            <div className="shadow-[0_0_100px_rgba(0,0,0,0.5)] scale-[0.8] origin-top md:scale-100">
                                <SessionReport
                                    type={type}
                                    session={{
                                        ...formData,
                                        player_id: type === 'readaptation' ? selectedPlayerId : selectedPlayerIds[0]
                                    }}
                                    player={players.find(p => p.id === (type === 'readaptation' ? selectedPlayerId : selectedPlayerIds[0]))}
                                    players={players.filter(p => selectedPlayerIds.includes(p.id))}
                                    injury={null}
                                    staff={staff.find(s => s.id === formData.staff_id)}
                                    gymExercises={gymExercises}
                                    fieldExercises={fieldExercises}
                                    library={localLibrary}
                                    clubSettings={organization}
                                    externalLoad={externalLoad}
                                    gpsMaxValues={gpsMaxValues}
                                />
                                {/* Hidden portal for reliable printing - Mounted only when needed */}
                                {isPreparingPrint && (
                                    <SessionReport
                                        forPrint
                                        type={type}
                                        session={{
                                            ...formData,
                                            player_id: type === 'readaptation' ? selectedPlayerId : selectedPlayerIds[0]
                                        }}
                                        player={players.find(p => p.id === (type === 'readaptation' ? selectedPlayerId : selectedPlayerIds[0]))}
                                        players={players.filter(p => selectedPlayerIds.includes(p.id))}
                                        injury={null}
                                        staff={staff.find(s => s.id === formData.staff_id)}
                                        gymExercises={gymExercises}
                                        fieldExercises={fieldExercises}
                                        library={localLibrary}
                                        clubSettings={organization}
                                        externalLoad={externalLoad}
                                        gpsMaxValues={gpsMaxValues}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Espaciador inferior para asegurar que el contenido no quede tapado por el botón en scroll final */}
            <div className="h-32" />

            <NewExerciseModal
                isOpen={isNewExerciseModalOpen}
                onClose={() => setIsNewExerciseModalOpen(false)}
                onSave={(newEx: any) => setLocalLibrary((prev: any[]) => [...prev, newEx])}
                exerciseTypes={exerciseTypes}
                getTranslatedName={getTranslatedName}
                organizationId={organizationId}
                existingTags={existingTags}
            />
            {/* BULK UPDATE MODAL */}
            {showBulkUpdateModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
                    <div className="relative bg-white dark:bg-zinc-950 rounded-[2.5rem] p-10 max-w-lg w-full shadow-2xl border border-white/10">
                        <div className="w-20 h-20 bg-primary/10 rounded-3xl flex items-center justify-center mb-8 mx-auto border border-primary/20">
                            <Users className="w-10 h-10 text-primary" />
                        </div>
                        <h3 className="text-2xl font-black text-center mb-4 tracking-tight uppercase">Actualización Grupal</h3>
                        <p className="text-muted-foreground text-center mb-10 leading-relaxed font-bold">
                            Esta sesión fue creada originalmente para varios jugadores. ¿Deseas aplicar estos cambios a <span className="text-primary font-black">TODAS</span> las sesiones de este grupo o <span className="text-foreground font-black">SOLO</span> a la de este jugador?
                        </p>
                        <div className="grid grid-cols-1 gap-4">
                            <button
                                type="button"
                                onClick={() => handleBulkUpdate(true)}
                                className="w-full bg-primary text-white py-5 rounded-2xl font-black text-xs uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-xl flex items-center justify-center gap-3"
                            >
                                <Check className="w-5 h-5" />
                                Actualizar todas las sesiones
                            </button>
                            <button
                                type="button"
                                onClick={() => handleBulkUpdate(false)}
                                className="w-full bg-slate-100 dark:bg-zinc-800 text-foreground py-5 rounded-2xl font-black text-xs uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
                            >
                                <User className="w-5 h-5" />
                                Sólo esta sesión
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowBulkUpdateModal(false)}
                                className="w-full py-3 text-muted-foreground font-bold text-xs uppercase tracking-widest hover:text-foreground transition-all"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </form>
    )
}

// --- Components ---

function ExerciseHeader() {
    const { t } = useI18n()
    return (
        <div className="hidden lg:flex items-center gap-2 px-2 pb-1 text-[10px] font-black uppercase text-slate-400 tracking-wider text-center">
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
            'propiocepcion': ['propiocepción', 'propiocepcion', 'proprioception'],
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

function NewExerciseModal({ isOpen, onClose, onSave, exerciseTypes = [], getTranslatedName = () => '', organizationId, existingTags = [] }: any) {
    const { t } = useI18n()
    const [name, setName] = useState('')
    const [type, setType] = useState('')
    const [subtype, setSubtype] = useState('')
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
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
            <div className="bg-white dark:bg-zinc-900 w-full max-w-lg rounded-3xl shadow-2xl p-6 border border-white/20 max-h-[90vh] overflow-y-auto custom-scrollbar">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2 border-b border-border/50 pb-4">
                    <Dumbbell className="w-6 h-6 text-primary/50" /> {t('session_form.new_exercise_title')}
                </h3>

                <div className="space-y-5 text-foreground">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="text-xs font-bold mb-1.5 block opacity-60">{t('session_form.exercise_name')} <span className="text-red-500">*</span></label>
                            <input autoFocus value={name} onChange={e => setName(e.target.value)} className="w-full h-10 px-4 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl" placeholder={t('session_form.exercise_placeholder')} />
                        </div>
                        
                        <div className="col-span-2 relative">
                            <label className="text-xs font-bold mb-1.5 block opacity-60">Etiquetas (Opcional, Enter para añadir)</label>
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
                            <label className="text-xs font-bold mb-1.5 block opacity-60">{t('session_form.category_label')}</label>
                            <select
                                value={`${type}${subtype ? `:${subtype}` : ''}`}
                                onChange={e => {
                                    const [t, s] = e.target.value.split(':')
                                    setType(t)
                                    setSubtype(s || '')
                                }}
                                className="w-full h-10 px-3 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-primary font-bold"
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
                            <label className="text-xs font-bold mb-1.5 block opacity-60">{t('session_form.material') || 'Material'}</label>
                            <input value={material} onChange={e => setMaterial(e.target.value)} className="w-full h-10 px-4 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl" placeholder={t('session_form.material_placeholder')} />
                        </div>

                        <div className="col-span-2">
                            <button
                                type="button"
                                onClick={() => setShowTactical(true)}
                                className="btn btn-sm bg-slate-800 text-white hover:bg-slate-700 flex items-center justify-center gap-2 px-4 py-2 rounded-xl border-border border"
                            >
                                <PenTool className="w-4 h-4" />
                                {tacticalBoardData ? 'Editar Diseño Táctico' : 'Dibujar Tarea Interactivamente'}
                            </button>
                            {tacticalBoardData && (
                                <p className="text-[10px] text-green-600 font-medium mt-1">✓ Diseño táctico guardado</p>
                            )}
                        </div>

                        <div className="col-span-2">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold mb-1.5 block opacity-60">{t('common.photo') || 'Foto/Vídeo (Archivo)'}</label>
                                    <ImageUploader
                                        currentImage={photoUrl}
                                        onUploadComplete={setPhotoUrl}
                                        bucket="images"
                                        path="exercises"
                                    />
                                </div>
                                <div className="space-y-4">
                                    <div>
                                        <label className="text-xs font-bold mb-1.5 block opacity-60">{t('session_form.url_label')} (Externo)</label>
                                        <div className="relative">
                                            <LinkIcon className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                                            <input
                                                value={mediaUrl}
                                                onChange={e => setMediaUrl(e.target.value)}
                                                className="w-full h-10 pl-10 pr-4 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl"
                                                placeholder="https://..."
                                            />
                                        </div>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-primary/5 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/20">
                                        <div className="flex gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-primary/50/20 flex items-center justify-center shrink-0">
                                                <ImageIcon className="w-4 h-4 text-primary/50" />
                                            </div>
                                            <p className="text-[10px] leading-relaxed text-primary dark:text-blue-300">
                                                {t('session_form.instruction_media')}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="col-span-2">
                            <label className="text-xs font-bold mb-1.5 block opacity-60">{t('session_form.desc_label')}</label>
                            <textarea value={description} onChange={e => setDescription(e.target.value)} className="w-full h-20 px-4 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl resize-none" placeholder={t('session_form.tech_details')} />
                        </div>
                    </div>

                    <div className="flex gap-3 pt-4 border-t border-border/50">
                        <button type="button" onClick={onClose} className="flex-1 h-12 rounded-2xl font-bold uppercase text-[11px] bg-slate-100 hover:bg-slate-200 transition-colors">{t('common.cancel')}</button>
                        <button type="button" onClick={handleSave} disabled={loading || !name} className="flex-1 h-12 rounded-2xl font-bold uppercase text-[11px] bg-primary text-white shadow-lg hover:bg-primary/90 transition-colors">
                            {loading ? t('session_form.saving') : t('session_form.create_btn')}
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
