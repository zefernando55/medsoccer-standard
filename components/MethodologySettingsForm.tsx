'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
    Plus, Trash2, Save, Loader2, Layers, Dumbbell,
    Stethoscope, Globe, ChevronDown, ChevronUp, Palette
} from 'lucide-react'

type ConfigType = 'phase' | 'exercise' | 'treatment'

interface MethodologyPhase {
    id: string
    name_es: string
    name_en: string
    name_fr: string
    name_ru: string
    color: string
    sort_order: number
}

interface MethodologyExerciseType {
    id: string
    type_es: string
    type_en: string
    type_fr: string
    type_ru: string
    subtype_es: string
    subtype_en: string
    subtype_fr: string
    subtype_ru: string
    sort_order: number
}

interface MethodologyTreatmentTechnique {
    id: string
    name_es: string
    name_en: string
    name_fr: string
    name_ru: string
    sort_order: number
}

export default function MethodologySettingsForm() {
    const supabase = createClient()
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [expandedType, setExpandedType] = useState<ConfigType | null>('phase')

    // Data states
    const [phases, setPhases] = useState<MethodologyPhase[]>([])
    const [exerciseTypes, setExerciseTypes] = useState<MethodologyExerciseType[]>([])
    const [treatments, setTreatments] = useState<MethodologyTreatmentTechnique[]>([])

    useEffect(() => {
        fetchConfig()
    }, [])

    const fetchConfig = async () => {
        setLoading(true)
        try {
            const [pRes, eRes, tRes] = await Promise.all([
                supabase.from('methodology_phases').select('*').order('sort_order'),
                supabase.from('methodology_exercise_types').select('*').order('sort_order'),
                supabase.from('methodology_treatment_techniques').select('*').order('sort_order')
            ])

            if (pRes.data) setPhases(pRes.data)
            if (eRes.data) setExerciseTypes(eRes.data)
            if (tRes.data) setTreatments(tRes.data)
        } catch (error) {
            console.error('Error fetching methodology config:', error)
        } finally {
            setLoading(false)
        }
    }

    // --- Actions ---
    const addPhase = () => {
        const newPhase: MethodologyPhase = {
            id: `temp-${Date.now()}`,
            name_es: 'Nueva Fase',
            name_en: '',
            name_fr: '',
            name_ru: '',
            color: '#3B82F6',
            sort_order: phases.length + 1
        }
        setPhases([...phases, newPhase])
    }

    const addExerciseType = () => {
        const newEt: MethodologyExerciseType = {
            id: `temp-${Date.now()}`,
            type_es: 'Nuevo Tipo',
            type_en: '',
            type_fr: '',
            type_ru: '',
            subtype_es: '',
            subtype_en: '',
            subtype_fr: '',
            subtype_ru: '',
            sort_order: exerciseTypes.length + 1
        }
        setExerciseTypes([...exerciseTypes, newEt])
    }

    const addTreatment = () => {
        const newT: MethodologyTreatmentTechnique = {
            id: `temp-${Date.now()}`,
            name_es: 'Nueva Técnica',
            name_en: '',
            name_fr: '',
            name_ru: '',
            sort_order: treatments.length + 1
        }
        setTreatments([...treatments, newT])
    }

    // --- Save Handler ---
    const handleSave = async () => {
        setSaving(true)
        try {
            // Divide into new (insert) and existing (update)
            const phasesToUpdate = phases.filter(p => !p.id.startsWith('temp'))
            const phasesToInsert = phases.filter(p => p.id.startsWith('temp')).map(({ id, ...rest }) => rest)

            const exerciseToUpdate = exerciseTypes.filter(e => !e.id.startsWith('temp'))
            const exerciseToInsert = exerciseTypes.filter(e => e.id.startsWith('temp')).map(({ id, ...rest }) => rest)

            const treatmentsToUpdate = treatments.filter(t => !t.id.startsWith('temp'))
            const treatmentsToInsert = treatments.filter(t => t.id.startsWith('temp')).map(({ id, ...rest }) => rest)

            const results = await Promise.all([
                // Phases
                phasesToInsert.length > 0 ? supabase.from('methodology_phases').insert(phasesToInsert) : Promise.resolve({ error: null }),
                ...phasesToUpdate.map(p => supabase.from('methodology_phases').update(p).eq('id', p.id)),

                // Exercise Types
                exerciseToInsert.length > 0 ? supabase.from('methodology_exercise_types').insert(exerciseToInsert) : Promise.resolve({ error: null }),
                ...exerciseToUpdate.map(e => supabase.from('methodology_exercise_types').update(e).eq('id', e.id)),

                // Treatments
                treatmentsToInsert.length > 0 ? supabase.from('methodology_treatment_techniques').insert(treatmentsToInsert) : Promise.resolve({ error: null }),
                ...treatmentsToUpdate.map(t => supabase.from('methodology_treatment_techniques').update(t).eq('id', t.id))
            ])

            // Check if any result has an error
            const firstError = results.find(r => r && (r as any).error)?.error
            if (firstError) throw firstError

            alert('Configuración guardada exitosamente.')
            fetchConfig() // Refresh IDs
        } catch (error: any) {
            console.error('Error saving methodology config:', error)
            alert(`Error al guardar la configuración: ${error.message || JSON.stringify(error)}`)
        } finally {
            setSaving(false)
        }
    }

    const deleteItem = async (table: string, id: string, type: ConfigType) => {
        if (!confirm('¿Estás seguro de eliminar este elemento?')) return

        if (id.startsWith('temp')) {
            if (type === 'phase') setPhases(phases.filter(p => p.id !== id))
            if (type === 'exercise') setExerciseTypes(exerciseTypes.filter(e => e.id !== id))
            if (type === 'treatment') setTreatments(treatments.filter(t => t.id !== id))
            return
        }

        try {
            const { error } = await supabase.from(table).delete().eq('id', id)
            if (error) throw error
            fetchConfig()
        } catch (error) {
            console.error('Error deleting item:', error)
            alert('No se pudo eliminar el elemento. Podría estar siendo usado en sesiones o lesiones.')
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            </div>
        )
    }

    return (
        <div className="space-y-6 max-w-5xl">
            {/* Header Info */}
            <div className="bg-blue-50 dark:bg-blue-900/10 p-6 rounded-2xl border border-blue-100 dark:border-blue-900/30 flex items-start gap-4 mb-4">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg text-blue-600 dark:text-blue-400">
                    <Globe className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="font-bold text-blue-900 dark:text-blue-400">Personalización de Metodología</h3>
                    <p className="text-sm text-blue-800/70 dark:text-blue-400/60 leading-relaxed">
                        Define las fases de recuperación, tipos de ejercicio y técnicas de tratamiento que usa tu club.
                        Para cada elemento, define su nombre en los 4 idiomas soportados para que la plataforma sea multilingüe automáticamente.
                    </p>
                </div>
            </div>

            {/* PHASES SECTION */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <button
                    onClick={() => setExpandedType(expandedType === 'phase' ? null : 'phase')}
                    className="w-full flex items-center justify-between p-6 hover:bg-muted/50 transition-colors"
                >
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-xl text-red-600 dark:text-red-400">
                            <Layers className="w-6 h-6" />
                        </div>
                        <div className="text-left">
                            <h2 className="text-xl font-bold text-foreground">Fases de Readaptación</h2>
                            <p className="text-sm text-muted-foreground">{phases.length} fases definidas</p>
                        </div>
                    </div>
                    {expandedType === 'phase' ? <ChevronUp /> : <ChevronDown />}
                </button>

                {expandedType === 'phase' && (
                    <div className="p-6 border-t border-border bg-muted/20 space-y-4">
                        <div className="grid grid-cols-1 gap-4">
                            {phases.map((phase, index) => (
                                <div key={phase.id} className="bg-card p-4 rounded-xl border border-border shadow-sm space-y-4">
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-3 flex-1">
                                            <div className="flex flex-col gap-1">
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Color</label>
                                                <input
                                                    type="color"
                                                    value={phase.color || '#3B82F6'}
                                                    onChange={e => {
                                                        const newP = [...phases]
                                                        newP[index].color = e.target.value
                                                        setPhases(newP)
                                                    }}
                                                    className="w-10 h-10 rounded-lg cursor-pointer border-none p-1 bg-muted"
                                                />
                                            </div>
                                            <div className="flex-1">
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Orden</label>
                                                <input
                                                    type="number"
                                                    value={phase.sort_order || 0}
                                                    onChange={e => {
                                                        const newP = [...phases]
                                                        newP[index].sort_order = parseInt(e.target.value)
                                                        setPhases(newP)
                                                    }}
                                                    className="input py-1 text-sm bg-muted"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="flex flex-col">
                                                <button
                                                    onClick={() => {
                                                        if (index === 0) return;
                                                        const newP = [...phases];
                                                        const currentOrder = newP[index].sort_order;
                                                        newP[index].sort_order = newP[index - 1].sort_order;
                                                        newP[index - 1].sort_order = currentOrder;
                                                        setPhases(newP.sort((a, b) => a.sort_order - b.sort_order));
                                                    }}
                                                    className="p-1 hover:bg-muted rounded text-muted-foreground disabled:opacity-30"
                                                    disabled={index === 0}
                                                >
                                                    <ChevronUp className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (index === phases.length - 1) return;
                                                        const newP = [...phases];
                                                        const currentOrder = newP[index].sort_order;
                                                        newP[index].sort_order = newP[index + 1].sort_order;
                                                        newP[index + 1].sort_order = currentOrder;
                                                        setPhases(newP.sort((a, b) => a.sort_order - b.sort_order));
                                                    }}
                                                    className="p-1 hover:bg-muted rounded text-muted-foreground disabled:opacity-30"
                                                    disabled={index === phases.length - 1}
                                                >
                                                    <ChevronDown className="w-4 h-4" />
                                                </button>
                                            </div>
                                            <button
                                                onClick={() => deleteItem('methodology_phases', phase.id, 'phase')}
                                                className="p-2 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Español (ES)</label>
                                            <input value={phase.name_es || ''} onChange={e => { const n = [...phases]; n[index].name_es = e.target.value; setPhases(n) }} className="input py-2 text-sm" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">English (EN)</label>
                                            <input value={phase.name_en || ''} onChange={e => { const n = [...phases]; n[index].name_en = e.target.value; setPhases(n) }} className="input py-2 text-sm placeholder:italic" placeholder="Rehabilitation..." />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Français (FR)</label>
                                            <input value={phase.name_fr || ''} onChange={e => { const n = [...phases]; n[index].name_fr = e.target.value; setPhases(n) }} className="input py-2 text-sm placeholder:italic" placeholder="Rééducation..." />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Русский (RU)</label>
                                            <input value={phase.name_ru || ''} onChange={e => { const n = [...phases]; n[index].name_ru = e.target.value; setPhases(n) }} className="input py-2 text-sm placeholder:italic" placeholder="Реабилитация..." />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button onClick={addPhase} className="btn w-full border-2 border-dashed border-red-200 dark:border-red-900/30 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/10 py-3 flex items-center justify-center gap-2 font-bold transition-all">
                            <Plus className="w-4 h-4" /> Añadir Nueva Fase
                        </button>
                    </div>
                )}
            </div>

            {/* EXERCISE TYPES SECTION */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <button
                    onClick={() => setExpandedType(expandedType === 'exercise' ? null : 'exercise')}
                    className="w-full flex items-center justify-between p-6 hover:bg-muted/50 transition-colors"
                >
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-xl text-amber-600 dark:text-amber-400">
                            <Dumbbell className="w-6 h-6" />
                        </div>
                        <div className="text-left">
                            <h2 className="text-xl font-bold text-foreground">Tipos de Ejercicio</h2>
                            <p className="text-sm text-muted-foreground">{exerciseTypes.length} tipos/subtipos definidos</p>
                        </div>
                    </div>
                    {expandedType === 'exercise' ? <ChevronUp /> : <ChevronDown />}
                </button>

                {expandedType === 'exercise' && (
                    <div className="p-6 border-t border-border bg-muted/20 space-y-4">
                        <div className="grid grid-cols-1 gap-4">
                            {exerciseTypes.map((et, index) => (
                                <div key={et.id} className="bg-card p-4 rounded-xl border border-border shadow-sm space-y-4">
                                    <div className="flex justify-between items-center bg-muted/30 p-2 rounded-lg">
                                        <div className="flex items-center gap-4 flex-1">
                                            <div className="flex items-center gap-2">
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Orden</label>
                                                <input
                                                    type="number"
                                                    value={et.sort_order || 0}
                                                    onChange={e => {
                                                        const newE = [...exerciseTypes]
                                                        newE[index].sort_order = parseInt(e.target.value)
                                                        setExerciseTypes(newE)
                                                    }}
                                                    className="w-16 input py-1 text-xs bg-muted"
                                                />
                                            </div>
                                            <span className="text-xs font-bold text-muted-foreground uppercase">Ejercicio #{index + 1}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="flex flex-col">
                                                <button
                                                    onClick={() => {
                                                        if (index === 0) return;
                                                        const newE = [...exerciseTypes];
                                                        const currentOrder = newE[index].sort_order;
                                                        newE[index].sort_order = newE[index - 1].sort_order;
                                                        newE[index - 1].sort_order = currentOrder;
                                                        setExerciseTypes(newE.sort((a, b) => a.sort_order - b.sort_order));
                                                    }}
                                                    className="p-1 hover:bg-muted rounded text-muted-foreground disabled:opacity-30"
                                                    disabled={index === 0}
                                                >
                                                    <ChevronUp className="w-3" />
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (index === exerciseTypes.length - 1) return;
                                                        const newE = [...exerciseTypes];
                                                        const currentOrder = newE[index].sort_order;
                                                        newE[index].sort_order = newE[index + 1].sort_order;
                                                        newE[index + 1].sort_order = currentOrder;
                                                        setExerciseTypes(newE.sort((a, b) => a.sort_order - b.sort_order));
                                                    }}
                                                    className="p-1 hover:bg-muted rounded text-muted-foreground disabled:opacity-30"
                                                    disabled={index === exerciseTypes.length - 1}
                                                >
                                                    <ChevronDown className="w-3" />
                                                </button>
                                            </div>
                                            <button
                                                onClick={() => deleteItem('methodology_exercise_types', et.id, 'exercise')}
                                                className="p-2 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        {/* TIPO */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                                            <div>
                                                <label className="text-[10px] font-bold text-amber-600 uppercase px-1">Tipo (ES)</label>
                                                <input value={et.type_es || ''} onChange={e => { const n = [...exerciseTypes]; n[index].type_es = e.target.value; setExerciseTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Type (EN)</label>
                                                <input value={et.type_en || ''} onChange={e => { const n = [...exerciseTypes]; n[index].type_en = e.target.value; setExerciseTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Type (FR)</label>
                                                <input value={et.type_fr || ''} onChange={e => { const n = [...exerciseTypes]; n[index].type_fr = e.target.value; setExerciseTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Тип (RU)</label>
                                                <input value={et.type_ru || ''} onChange={e => { const n = [...exerciseTypes]; n[index].type_ru = e.target.value; setExerciseTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                        </div>
                                        {/* SUBTIPO */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-muted/10 p-2 rounded-lg">
                                            <div>
                                                <label className="text-[10px] font-bold text-amber-500 uppercase px-1">Subtipo (ES)</label>
                                                <input value={et.subtype_es || ''} onChange={e => { const n = [...exerciseTypes]; n[index].subtype_es = e.target.value; setExerciseTypes(n) }} className="input py-1 text-xs placeholder:italic" placeholder="Opcional..." />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Subtype (EN)</label>
                                                <input value={et.subtype_en || ''} onChange={e => { const n = [...exerciseTypes]; n[index].subtype_en = e.target.value; setExerciseTypes(n) }} className="input py-1 text-xs" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Subtype (FR)</label>
                                                <input value={et.subtype_fr || ''} onChange={e => { const n = [...exerciseTypes]; n[index].subtype_fr = e.target.value; setExerciseTypes(n) }} className="input py-1 text-xs" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Подтип (RU)</label>
                                                <input value={et.subtype_ru || ''} onChange={e => { const n = [...exerciseTypes]; n[index].subtype_ru = e.target.value; setExerciseTypes(n) }} className="input py-1 text-xs" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button onClick={addExerciseType} className="btn w-full border-2 border-dashed border-amber-200 dark:border-amber-900/30 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/10 py-3 flex items-center justify-center gap-2 font-bold transition-all">
                            <Plus className="w-4 h-4" /> Añadir Tipo/Subtipo
                        </button>
                    </div>
                )}
            </div>

            {/* TREATMENTS SECTION */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <button
                    onClick={() => setExpandedType(expandedType === 'treatment' ? null : 'treatment')}
                    className="w-full flex items-center justify-between p-6 hover:bg-muted/50 transition-colors"
                >
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl text-blue-600 dark:text-blue-400">
                            <Stethoscope className="w-6 h-6" />
                        </div>
                        <div className="text-left">
                            <h2 className="text-xl font-bold text-foreground">Técnicas de Tratamiento</h2>
                            <p className="text-sm text-muted-foreground">{treatments.length} técnicas configuradas</p>
                        </div>
                    </div>
                    {expandedType === 'treatment' ? <ChevronUp /> : <ChevronDown />}
                </button>

                {expandedType === 'treatment' && (
                    <div className="p-6 border-t border-border bg-muted/20 space-y-4">
                        <div className="grid grid-cols-1 gap-4">
                            {treatments.map((t, index) => (
                                <div key={t.id} className="bg-card p-4 rounded-xl border border-border shadow-sm">
                                    <div className="flex items-center justify-between gap-4 mb-3">
                                        <span className="text-[10px] font-bold text-muted-foreground uppercase">Técnica #{index + 1}</span>
                                        <button
                                            onClick={() => deleteItem('methodology_treatment_techniques', t.id, 'treatment')}
                                            className="p-1.5 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Español (ES)</label>
                                            <input value={t.name_es || ''} onChange={e => { const n = [...treatments]; n[index].name_es = e.target.value; setTreatments(n) }} className="input py-2 text-sm" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">English (EN)</label>
                                            <input value={t.name_en || ''} onChange={e => { const n = [...treatments]; n[index].name_en = e.target.value; setTreatments(n) }} className="input py-2 text-sm" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Français (FR)</label>
                                            <input value={t.name_fr || ''} onChange={e => { const n = [...treatments]; n[index].name_fr = e.target.value; setTreatments(n) }} className="input py-2 text-sm" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">Русский (RU)</label>
                                            <input value={t.name_ru || ''} onChange={e => { const n = [...treatments]; n[index].name_ru = e.target.value; setTreatments(n) }} className="input py-2 text-sm" />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button onClick={addTreatment} className="btn w-full border-2 border-dashed border-blue-200 dark:border-blue-900/30 text-blue-600 hover:bg-blue-100/30 py-3 flex items-center justify-center gap-2 font-bold transition-all">
                            <Plus className="w-4 h-4" /> Añadir Nueva Técnica
                        </button>
                    </div>
                )}
            </div>

            {/* FINAL ACTIONS */}
            <div className="flex justify-end pt-6 border-t border-border sticky bottom-0 bg-background/80 backdrop-blur pb-6 z-10">
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-12 py-4 rounded-2xl font-black transition-all shadow-xl shadow-blue-900/20 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100"
                >
                    {saving ? (
                        <>
                            <Loader2 className="w-6 h-6 animate-spin" />
                            Guardando Metodología...
                        </>
                    ) : (
                        <>
                            <Save className="w-6 h-6" />
                            Guardar Configuración Global
                        </>
                    )}
                </button>
            </div>
        </div>
    )
}
