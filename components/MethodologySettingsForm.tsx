'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
    Plus, Trash2, Save, Loader2, Layers, Dumbbell,
    Stethoscope, Globe, ChevronDown, ChevronUp, Palette
} from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'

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

interface MethodologySupplementType {
    id: string
    name_es: string
    name_en: string
    name_fr: string
    name_ru: string
    level: number
    parent_id: string | null
    sort_order: number
}

export default function MethodologySettingsForm() {
    const { t } = useI18n()
    const supabase = createClient()
    const { organizationId } = useOrganizationId()
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [expandedType, setExpandedType] = useState<ConfigType | 'supplement' | null>('phase')

    // Data states
    const [phases, setPhases] = useState<MethodologyPhase[]>([])
    const [exerciseTypes, setExerciseTypes] = useState<MethodologyExerciseType[]>([])
    const [treatments, setTreatments] = useState<MethodologyTreatmentTechnique[]>([])
    const [supplementTypes, setSupplementTypes] = useState<MethodologySupplementType[]>([])

    useEffect(() => {
        if (organizationId) {
            fetchConfig()
        }
    }, [organizationId])

    const fetchConfig = async () => {
        if (!organizationId) return
        setLoading(true)
        try {
            const [pRes, eRes, tRes, sRes] = await Promise.all([
                supabase.from('methodology_phases').select('*').eq('organization_id', organizationId).order('sort_order'),
                supabase.from('methodology_exercise_types').select('*').eq('organization_id', organizationId).order('sort_order'),
                supabase.from('methodology_treatment_techniques').select('*').eq('organization_id', organizationId).order('sort_order'),
                supabase.from('methodology_supplement_types').select('*').eq('organization_id', organizationId).order('sort_order')
            ])

            let pData = pRes.data || []
            let eData = eRes.data || []
            let tData = tRes.data || []
            let sData = sRes.data || []

            // Fallback individual for Supplement Types if empty
            if (sData.length === 0) {
                const { data: sDef } = await supabase.from('methodology_supplement_types').select('*').is('organization_id', null).order('sort_order')
                let sourceData = sDef || []

                // If no global defaults, try the default organization ID
                if (sourceData.length === 0) {
                    const { data: sDeportivo } = await supabase.from('methodology_supplement_types').select('*').eq('organization_id', '00000000-0000-0000-0000-000000000001').order('sort_order')
                    sourceData = sDeportivo || []
                }

                if (sourceData.length > 0) {
                    // Map to temp IDs and update parent_id to maintain hierarchy in state
                    sData = sourceData.map(s => ({
                        ...s,
                        id: `temp-${s.id}`,
                        parent_id: s.parent_id ? `temp-${s.parent_id}` : null
                    }))
                }
            }

            // Fallback for others if all are empty (original logic preserved for consistency)
            if (pData.length === 0 && eData.length === 0 && tData.length === 0) {
                const [pDef, eDef, tDef] = await Promise.all([
                    supabase.from('methodology_phases').select('*').is('organization_id', null).order('sort_order'),
                    supabase.from('methodology_exercise_types').select('*').is('organization_id', null).order('sort_order'),
                    supabase.from('methodology_treatment_techniques').select('*').is('organization_id', null).order('sort_order'),
                ])

                const useDefaultOrg = (pDef.data?.length || 0) === 0;

                if (useDefaultOrg) {
                    const [pDep, eDep, tDep] = await Promise.all([
                        supabase.from('methodology_phases').select('*').eq('organization_id', '00000000-0000-0000-0000-000000000001').order('sort_order'),
                        supabase.from('methodology_exercise_types').select('*').eq('organization_id', '00000000-0000-0000-0000-000000000001').order('sort_order'),
                        supabase.from('methodology_treatment_techniques').select('*').eq('organization_id', '00000000-0000-0000-0000-000000000001').order('sort_order'),
                    ])
                    pData = (pDep.data || []).map(p => ({ ...p, id: `temp-p-${p.id}` }))
                    eData = (eDep.data || []).map(e => ({ ...e, id: `temp-e-${e.id}` }))
                    tData = (tDep.data || []).map(t => ({ ...t, id: `temp-t-${t.id}` }))
                } else {
                    pData = (pDef.data || []).map(p => ({ ...p, id: `temp-p-${p.id}` }))
                    eData = (eDef.data || []).map(e => ({ ...e, id: `temp-e-${e.id}` }))
                    tData = (tDef.data || []).map(t => ({ ...t, id: `temp-t-${t.id}` }))
                }
            }

            setPhases(pData)
            setExerciseTypes(eData)
            setTreatments(tData)
            setSupplementTypes(sData)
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

    const addSupplementType = (level: number, parent_id: string | null = null) => {
        const newS: MethodologySupplementType = {
            id: `temp-${Date.now()}`,
            name_es: level === 1 ? 'Nueva Categoría' : level === 2 ? 'Nuevo Subtipo' : 'Nuevo Suplemento',
            name_en: '',
            name_fr: '',
            name_ru: '',
            level,
            parent_id,
            sort_order: supplementTypes.filter(s => s.level === level && s.parent_id === parent_id).length + 1
        }
        setSupplementTypes([...supplementTypes, newS])
    }

    // --- Save Handler ---
    const handleSave = async () => {
        setSaving(true)
        try {
            if (!organizationId) throw new Error('No organization found')
            // Divide into new (insert) and existing (update)
            const phasesToUpdate = phases.filter(p => !p.id.startsWith('temp'))
            const phasesToInsert = phases.filter(p => p.id.startsWith('temp')).map(({ id, ...rest }) => ({ ...rest, organization_id: organizationId }))

            const exerciseToUpdate = exerciseTypes.filter(e => !e.id.startsWith('temp'))
            const exerciseToInsert = exerciseTypes.filter(e => e.id.startsWith('temp')).map(({ id, ...rest }) => ({ ...rest, organization_id: organizationId }))

            const treatmentsToUpdate = treatments.filter(t => !t.id.startsWith('temp'))
            const treatmentsToInsert = treatments.filter(t => t.id.startsWith('temp')).map(({ id, ...rest }) => ({ ...rest, organization_id: organizationId }))

            const supplementsToUpdate = supplementTypes.filter(s => !s.id.startsWith('temp'))
            const supplementsToInsert = supplementTypes.filter(s => s.id.startsWith('temp')).map(({ id, ...rest }) => ({ ...rest, organization_id: organizationId }))

            const results = await Promise.all([
                // Phases
                phasesToInsert.length > 0 ? supabase.from('methodology_phases').insert(phasesToInsert) : Promise.resolve({ error: null }),
                ...phasesToUpdate.map(p => supabase.from('methodology_phases').update(p).eq('id', p.id)),

                // Exercise Types
                exerciseToInsert.length > 0 ? supabase.from('methodology_exercise_types').insert(exerciseToInsert) : Promise.resolve({ error: null }),
                ...exerciseToUpdate.map(e => supabase.from('methodology_exercise_types').update(e).eq('id', e.id)),

                // Treatments
                treatmentsToInsert.length > 0 ? supabase.from('methodology_treatment_techniques').insert(treatmentsToInsert) : Promise.resolve({ error: null }),
                ...treatmentsToUpdate.map(t => supabase.from('methodology_treatment_techniques').update(t).eq('id', t.id)),
            ])

            // Check if any result has an error
            const firstError = results.find(r => r && (r as any).error)?.error
            if (firstError) throw firstError

            // SUPPLEMENTS: Handle level by level to resolve temp parent IDs
            const tempToRealId: Record<string, string> = {};

            // Helper to save a level
            const saveLevel = async (level: number) => {
                const items = supplementTypes.filter(s => s.level === level);
                for (const item of items) {
                    const isNew = item.id.startsWith('temp');
                    const parentId = item.parent_id && item.parent_id.startsWith('temp')
                        ? tempToRealId[item.parent_id]
                        : item.parent_id;

                    const payload = {
                        name_es: item.name_es,
                        name_en: item.name_en,
                        name_fr: item.name_fr,
                        name_ru: item.name_ru,
                        level: item.level,
                        sort_order: item.sort_order,
                        parent_id: parentId,
                        organization_id: organizationId
                    };

                    if (isNew) {
                        const { data, error } = await supabase.from('methodology_supplement_types').insert(payload).select('id').single();
                        if (error) throw error;
                        tempToRealId[item.id] = data.id;
                    } else {
                        const { error } = await supabase.from('methodology_supplement_types').update(payload).eq('id', item.id);
                        if (error) throw error;
                    }
                }
            };

            await saveLevel(1);
            await saveLevel(2);
            await saveLevel(3);

            alert(t('settings.club.success'))
            fetchConfig() // Refresh IDs
        } catch (error: any) {
            console.error('Error saving methodology config:', error)
            alert(`${t('settings.club.error')}: ${error.message || JSON.stringify(error)}`)
        } finally {
            setSaving(false)
        }
    }

    const deleteItem = async (table: string, id: string, type: ConfigType) => {
        if (!confirm(t('settings.methodology.confirm_delete'))) return

        if (id.startsWith('temp')) {
            if (type === 'phase') setPhases(phases.filter(p => p.id !== id))
            if (type === 'exercise') setExerciseTypes(exerciseTypes.filter(e => e.id !== id))
            if (type === 'treatment') setTreatments(treatments.filter(t => t.id !== id))
            if (type === 'supplement' as any) setSupplementTypes(supplementTypes.filter(s => s.id !== id))
            return
        }

        try {
            const { error } = await supabase.from(table).delete().eq('id', id)
            if (error) throw error
            fetchConfig()
        } catch (error) {
            console.error('Error deleting item:', error)
            alert(t('settings.methodology.error_delete'))
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
            </div>
        )
    }

    return (
        <div className="space-y-6 max-w-5xl">
            {/* Header Info */}
            <div className="bg-primary/5 dark:bg-blue-900/10 p-6 rounded-2xl border border-blue-100 dark:border-blue-900/30 flex items-start gap-4 mb-4">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg text-primary dark:text-blue-400">
                    <Globe className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="font-bold text-blue-900 dark:text-blue-400">{t('settings.methodology.subtitle')}</h3>
                    <p className="text-sm text-blue-800/70 dark:text-blue-400/60 leading-relaxed">
                        {t('settings.methodology.desc')}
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
                            <h2 className="text-xl font-bold text-foreground">{t('settings.methodology.phases_title')}</h2>
                            <p className="text-sm text-muted-foreground">{t('settings.methodology.phases_count', { count: phases.length })}</p>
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
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_color')}</label>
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
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_order')}</label>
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
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_es')}</label>
                                            <input value={phase.name_es || ''} onChange={e => { const n = [...phases]; n[index].name_es = e.target.value; setPhases(n) }} className="input py-2 text-sm" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_en')}</label>
                                            <input value={phase.name_en || ''} onChange={e => { const n = [...phases]; n[index].name_en = e.target.value; setPhases(n) }} className="input py-2 text-sm placeholder:italic" placeholder={t('settings.methodology.placeholder_en')} />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_fr')}</label>
                                            <input value={phase.name_fr || ''} onChange={e => { const n = [...phases]; n[index].name_fr = e.target.value; setPhases(n) }} className="input py-2 text-sm placeholder:italic" placeholder={t('settings.methodology.placeholder_fr')} />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_ru')}</label>
                                            <input value={phase.name_ru || ''} onChange={e => { const n = [...phases]; n[index].name_ru = e.target.value; setPhases(n) }} className="input py-2 text-sm placeholder:italic" placeholder={t('settings.methodology.placeholder_ru')} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button onClick={addPhase} className="btn w-full border-2 border-dashed border-red-200 dark:border-red-900/30 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/10 py-3 flex items-center justify-center gap-2 font-bold transition-all">
                            <Plus className="w-4 h-4" /> {t('settings.methodology.add_phase')}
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
                            <h2 className="text-xl font-bold text-foreground">{t('settings.methodology.exercise_types_title')}</h2>
                            <p className="text-sm text-muted-foreground">{t('settings.methodology.exercise_types_count', { count: exerciseTypes.length })}</p>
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
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_order')}</label>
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
                                                <label className="text-[10px] font-bold text-amber-600 uppercase px-1">{t('settings.methodology.label_es')}</label>
                                                <input value={et.type_es || ''} onChange={e => { const n = [...exerciseTypes]; n[index].type_es = e.target.value; setExerciseTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_en')}</label>
                                                <input value={et.type_en || ''} onChange={e => { const n = [...exerciseTypes]; n[index].type_en = e.target.value; setExerciseTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_fr')}</label>
                                                <input value={et.type_fr || ''} onChange={e => { const n = [...exerciseTypes]; n[index].type_fr = e.target.value; setExerciseTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_ru')}</label>
                                                <input value={et.type_ru || ''} onChange={e => { const n = [...exerciseTypes]; n[index].type_ru = e.target.value; setExerciseTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                        </div>
                                        {/* SUBTIPO */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-muted/10 p-2 rounded-lg">
                                            <div>
                                                <label className="text-[10px] font-bold text-amber-500 uppercase px-1">{t('settings.methodology.label_es')}</label>
                                                <input value={et.subtype_es || ''} onChange={e => { const n = [...exerciseTypes]; n[index].subtype_es = e.target.value; setExerciseTypes(n) }} className="input py-1 text-xs placeholder:italic" placeholder="Subtipo..." />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_en')}</label>
                                                <input value={et.subtype_en || ''} onChange={e => { const n = [...exerciseTypes]; n[index].subtype_en = e.target.value; setExerciseTypes(n) }} className="input py-1 text-xs" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_fr')}</label>
                                                <input value={et.subtype_fr || ''} onChange={e => { const n = [...exerciseTypes]; n[index].subtype_fr = e.target.value; setExerciseTypes(n) }} className="input py-1 text-xs" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_ru')}</label>
                                                <input value={et.subtype_ru || ''} onChange={e => { const n = [...exerciseTypes]; n[index].subtype_ru = e.target.value; setExerciseTypes(n) }} className="input py-1 text-xs" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button onClick={addExerciseType} className="btn w-full border-2 border-dashed border-amber-200 dark:border-amber-900/30 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/10 py-3 flex items-center justify-center gap-2 font-bold transition-all">
                            <Plus className="w-4 h-4" /> {t('settings.methodology.add_exercise_type')}
                        </button>
                    </div>
                )}
            </div>

            {/* SUPPLEMENT TYPES SECTION */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <button
                    onClick={() => setExpandedType(expandedType === 'supplement' ? null : 'supplement')}
                    className="w-full flex items-center justify-between p-6 hover:bg-muted/50 transition-colors"
                >
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl text-emerald-600 dark:text-emerald-400">
                            <Palette className="w-6 h-6" />
                        </div>
                        <div className="text-left">
                            <h2 className="text-xl font-bold text-foreground">
                                {t('settings.methodology.supplement_types_title' as any) || 'Tipología de Suplementación'}
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                {t('settings.methodology.supplement_types_desc' as any) || 'Configura categorías, subtipos y suplementos específicos'}
                            </p>
                        </div>
                    </div>
                    {expandedType === 'supplement' ? <ChevronUp /> : <ChevronDown />}
                </button>

                {expandedType === 'supplement' && (
                    <div className="p-6 border-t border-border bg-muted/20 space-y-6">
                        {/* Level 1: Categories */}
                        {supplementTypes.filter(s => s.level === 1).sort((a, b) => a.sort_order - b.sort_order).map((cat) => (
                            <div key={cat.id} className="bg-card p-4 rounded-xl border border-border shadow-sm space-y-4">
                                <div className="flex items-center justify-between gap-4">
                                    <div className="flex-1 space-y-3">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_es')}</label>
                                                <input
                                                    value={cat.name_es}
                                                    onChange={e => {
                                                        const n = [...supplementTypes];
                                                        const idx = n.findIndex(s => s.id === cat.id);
                                                        n[idx].name_es = e.target.value;
                                                        setSupplementTypes(n);
                                                    }}
                                                    className="input py-2 font-black text-rose-600 uppercase tracking-tight"
                                                    placeholder={t('settings.methodology.placeholder_category' as any)}
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_en')}</label>
                                                <input value={cat.name_en || ''} onChange={e => { const n = [...supplementTypes]; const idx = n.findIndex(s => s.id === cat.id); n[idx].name_en = e.target.value; setSupplementTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_fr')}</label>
                                                <input value={cat.name_fr || ''} onChange={e => { const n = [...supplementTypes]; const idx = n.findIndex(s => s.id === cat.id); n[idx].name_fr = e.target.value; setSupplementTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_ru')}</label>
                                                <input value={cat.name_ru || ''} onChange={e => { const n = [...supplementTypes]; const idx = n.findIndex(s => s.id === cat.id); n[idx].name_ru = e.target.value; setSupplementTypes(n) }} className="input py-2 text-sm" />
                                            </div>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => deleteItem('methodology_supplement_types', cat.id, 'supplement' as any)}
                                        className="p-1.5 text-destructive hover:bg-destructive/10 rounded-lg"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Level 2: Subcategories */}
                                <div className="ml-8 space-y-4 border-l-2 border-muted pl-4">
                                    {supplementTypes.filter(s => s.level === 2 && s.parent_id === cat.id).sort((a, b) => a.sort_order - b.sort_order).map((sub) => (
                                        <div key={sub.id} className="space-y-3">
                                            <div className="flex items-center justify-between gap-4">
                                                <div className="flex-1 space-y-3">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                        <div>
                                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_es')}</label>
                                                            <input
                                                                value={sub.name_es}
                                                                onChange={e => {
                                                                    const n = [...supplementTypes];
                                                                    const idx = n.findIndex(s => s.id === sub.id);
                                                                    n[idx].name_es = e.target.value;
                                                                    setSupplementTypes(n);
                                                                }}
                                                                className="input py-1 text-sm font-bold italic text-foreground"
                                                                placeholder={t('settings.methodology.placeholder_subcategory' as any)}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_en')}</label>
                                                            <input value={sub.name_en || ''} onChange={e => { const n = [...supplementTypes]; const idx = n.findIndex(s => s.id === sub.id); n[idx].name_en = e.target.value; setSupplementTypes(n) }} className="input py-1 text-sm italic" />
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                        <div>
                                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_fr')}</label>
                                                            <input value={sub.name_fr || ''} onChange={e => { const n = [...supplementTypes]; const idx = n.findIndex(s => s.id === sub.id); n[idx].name_fr = e.target.value; setSupplementTypes(n) }} className="input py-1 text-sm italic" />
                                                        </div>
                                                        <div>
                                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_ru')}</label>
                                                            <input value={sub.name_ru || ''} onChange={e => { const n = [...supplementTypes]; const idx = n.findIndex(s => s.id === sub.id); n[idx].name_ru = e.target.value; setSupplementTypes(n) }} className="input py-1 text-sm italic" />
                                                        </div>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => deleteItem('methodology_supplement_types', sub.id, 'supplement' as any)}
                                                    className="p-1 text-destructive hover:bg-destructive/10 rounded"
                                                >
                                                    <Trash2 className="w-3 h-3" />
                                                </button>
                                            </div>

                                            {/* Level 3: Specific Supplements */}
                                            <div className="ml-6 space-y-2">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                    {supplementTypes.filter(s => s.level === 3 && s.parent_id === sub.id).sort((a, b) => a.sort_order - b.sort_order).map((item) => (
                                                        <div key={item.id} className="group bg-muted/20 p-2 rounded-lg border border-transparent hover:border-border transition-all">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <input
                                                                    value={item.name_es}
                                                                    onChange={e => {
                                                                        const n = [...supplementTypes];
                                                                        const idx = n.findIndex(s => s.id === item.id);
                                                                        n[idx].name_es = e.target.value;
                                                                        setSupplementTypes(n);
                                                                    }}
                                                                    className="input py-1 text-xs flex-1 bg-card"
                                                                    placeholder={t('settings.methodology.placeholder_supplement' as any)}
                                                                />
                                                                <button
                                                                    onClick={() => deleteItem('methodology_supplement_types', item.id, 'supplement' as any)}
                                                                    className="opacity-0 group-hover:opacity-100 p-1 text-destructive hover:bg-destructive/10 rounded"
                                                                >
                                                                    <Trash2 className="w-3 h-3" />
                                                                </button>
                                                            </div>
                                                            <input
                                                                value={item.name_en || ''}
                                                                onChange={e => {
                                                                    const n = [...supplementTypes];
                                                                    const idx = n.findIndex(s => s.id === item.id);
                                                                    n[idx].name_en = e.target.value;
                                                                    setSupplementTypes(n);
                                                                }}
                                                                className="input py-1 text-[10px] flex-1 bg-transparent border-none placeholder:italic"
                                                                placeholder="English version..."
                                                            />
                                                            <input
                                                                value={item.name_fr || ''}
                                                                onChange={e => {
                                                                    const n = [...supplementTypes];
                                                                    const idx = n.findIndex(s => s.id === item.id);
                                                                    n[idx].name_fr = e.target.value;
                                                                    setSupplementTypes(n);
                                                                }}
                                                                className="input py-1 text-[10px] flex-1 bg-transparent border-none placeholder:italic"
                                                                placeholder="French version..."
                                                            />
                                                            <input
                                                                value={item.name_ru || ''}
                                                                onChange={e => {
                                                                    const n = [...supplementTypes];
                                                                    const idx = n.findIndex(s => s.id === item.id);
                                                                    n[idx].name_ru = e.target.value;
                                                                    setSupplementTypes(n);
                                                                }}
                                                                className="input py-1 text-[10px] flex-1 bg-transparent border-none placeholder:italic"
                                                                placeholder="Russian version..."
                                                            />
                                                        </div>
                                                    ))}
                                                </div>
                                                <button
                                                    onClick={() => addSupplementType(3, sub.id)}
                                                    className="flex items-center gap-1.5 text-[10px] font-black uppercase text-muted-foreground hover:text-emerald-600 transition-colors px-2 py-1 border border-dashed border-border rounded-lg bg-muted/10"
                                                >
                                                    <Plus className="w-3 h-3" /> {t('settings.methodology.add_supplement' as any)}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    <button
                                        onClick={() => addSupplementType(2, cat.id)}
                                        className="flex items-center gap-2 text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors"
                                    >
                                        <Plus className="w-3 h-3" /> {t('settings.methodology.add_subcategory' as any)}
                                    </button>
                                </div>
                            </div>
                        ))}

                        <button onClick={() => addSupplementType(1)} className="btn w-full border-2 border-dashed border-emerald-200 dark:border-emerald-900/30 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/10 py-3 flex items-center justify-center gap-2 font-bold transition-all">
                            <Plus className="w-4 h-4" /> {t('settings.methodology.add_category' as any)}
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
                        <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl text-primary dark:text-blue-400">
                            <Stethoscope className="w-6 h-6" />
                        </div>
                        <div className="text-left">
                            <h2 className="text-xl font-bold text-foreground">{t('settings.methodology.treatments_title')}</h2>
                            <p className="text-sm text-muted-foreground">{t('settings.methodology.treatments_count', { count: treatments.length })}</p>
                        </div>
                    </div>
                    {expandedType === 'treatment' ? <ChevronUp /> : <ChevronDown />}
                </button>

                {expandedType === 'treatment' && (
                    <div className="p-6 border-t border-border bg-muted/20 space-y-4">
                        <div className="grid grid-cols-1 gap-4">
                            {treatments.map((treatment, index) => (
                                <div key={treatment.id} className="bg-card p-4 rounded-xl border border-border shadow-sm">
                                    <div className="flex items-center justify-between gap-4 mb-3">
                                        <span className="text-[10px] font-bold text-muted-foreground uppercase">Técnica #{index + 1}</span>
                                        <button
                                            onClick={() => deleteItem('methodology_treatment_techniques', treatment.id, 'treatment')}
                                            className="p-1.5 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_es')}</label>
                                            <input value={treatment.name_es || ''} onChange={e => { const n = [...treatments]; n[index].name_es = e.target.value; setTreatments(n) }} className="input py-2 text-sm" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_en')}</label>
                                            <input value={treatment.name_en || ''} onChange={e => { const n = [...treatments]; n[index].name_en = e.target.value; setTreatments(n) }} className="input py-2 text-sm" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_fr')}</label>
                                            <input value={treatment.name_fr || ''} onChange={e => { const n = [...treatments]; n[index].name_fr = e.target.value; setTreatments(n) }} className="input py-2 text-sm" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-muted-foreground uppercase px-1">{t('settings.methodology.label_ru')}</label>
                                            <input value={treatment.name_ru || ''} onChange={e => { const n = [...treatments]; n[index].name_ru = e.target.value; setTreatments(n) }} className="input py-2 text-sm" />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button onClick={addTreatment} className="btn w-full border-2 border-dashed border-blue-200 dark:border-blue-900/30 text-primary hover:bg-blue-100/30 py-3 flex items-center justify-center gap-2 font-bold transition-all">
                            <Plus className="w-4 h-4" /> {t('settings.methodology.add_treatment')}
                        </button>
                    </div>
                )}
            </div>

            {/* FINAL ACTIONS */}
            <div className="flex justify-end pt-6 border-t border-border sticky bottom-0 bg-background/80 backdrop-blur pb-6 z-10">
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex items-center gap-2 bg-primary hover:bg-primary text-white px-12 py-4 rounded-2xl font-black transition-all shadow-xl shadow-primary/20 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100"
                >
                    {saving ? (
                        <>
                            <Loader2 className="w-6 h-6 animate-spin" />
                            {t('settings.methodology.saving')}
                        </>
                    ) : (
                        <>
                            <Save className="w-6 h-6" />
                            {t('settings.methodology.save_btn')}
                        </>
                    )}
                </button>
            </div>
        </div>
    )
}
