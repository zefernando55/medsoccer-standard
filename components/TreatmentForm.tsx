'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { Plus, Trash2, X, Activity, Target } from 'lucide-react'
import TechniqueForm from './physiotherapy/TechniqueForm'
import { useMethodology } from '@/hooks/useMethodology'

interface TreatmentFormProps {
    activeInjuries?: any[]
    staffList?: any[]
    onSuccess?: () => void
    initialDate?: string
    initialData?: any
    readOnly?: boolean
}

const BODY_ZONES = [
    'Cabeza', 'Cuello', 'Hombro', 'Brazo', 'Codo', 'Antebrazo', 'Muñeca', 'Mano',
    'Pecho', 'Abdomen', 'Espalda Alta', 'Espalda Baja', 'Cadera',
    'Muslo', 'Isquiotibiales', 'Cuádriceps', 'Aductores',
    'Rodilla', 'Gemelo', 'Tobillo', 'Pie'
]

interface AppliedTechnique {
    id?: string
    technique_id: string | null
    technique_name: string
    body_zone: string
}

export default function TreatmentForm({ activeInjuries = [], staffList = [], onSuccess, initialDate, initialData, readOnly = false }: TreatmentFormProps) {
    const { t } = useI18n()
    const [players, setPlayers] = useState<any[]>([])
    const [physioTechniques, setPhysioTechniques] = useState<any[]>([])
    const { phases, getTranslatedName } = useMethodology()
    const [loading, setLoading] = useState(false)
    const [isTechniqueModalOpen, setIsTechniqueModalOpen] = useState(false)
    const [formData, setFormData] = useState({
        player_id: '',
        staff_id: '',
        treatment_date: new Date().toISOString().split('T')[0],
        treatment_time: '10:00',
        duration: 30,
        intensity: 'media',
        notes: '',
        treatment_type: 'preventivo',
        injury_id: null as string | null,
        momento: 'pre',
        lugar: 'Abegondo',
        laborable: 'si',
        phase: ''
    })

    const [appliedTechniques, setAppliedTechniques] = useState<AppliedTechnique[]>([
        { technique_id: null, technique_name: '', body_zone: '' }
    ])

    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()

    useEffect(() => {
        if (organizationId) {
            loadPlayers()
            loadTechniques()
            if (initialData?.id) {
                loadAppliedTechniques()
            }
        }
    }, [organizationId, initialData])

    // Load Initial Data or Date
    useEffect(() => {
        if (initialData) {
            setFormData({
                player_id: initialData.player_id || '',
                staff_id: initialData.staff_id || initialData.fisio_id || '',
                treatment_date: initialData.treatment_date ? initialData.treatment_date.split('T')[0] : new Date().toISOString().split('T')[0],
                treatment_time: initialData.treatment_time || '10:00',
                duration: initialData.duration || 30,
                intensity: initialData.intensity || 'media',
                notes: initialData.notes || '',
                treatment_type: initialData.treatment_type || 'preventivo',
                injury_id: initialData.injury_id || null,
                momento: initialData.momento || 'pre',
                lugar: initialData.lugar || 'Abegondo',
                laborable: initialData.laborable || 'si',
                phase: initialData.phase || ''
            })
        } else if (initialDate) {
            setFormData(prev => ({ ...prev, treatment_date: initialDate }))
        }
    }, [initialData, initialDate])

    const loadPlayers = async () => {
        if (!organizationId) return
        const { data } = await supabase
            .from('players')
            .select('id, name, number')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .order('name')
        setPlayers(data || [])
    }

    const loadTechniques = async () => {
        if (!organizationId) return
        const { data } = await supabase
            .from('physio_techniques')
            .select('*')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .order('name')
        setPhysioTechniques(data || [])
    }

    const loadAppliedTechniques = async () => {
        if (!initialData?.id) return
        const { data } = await supabase
            .from('treatment_techniques')
            .select('*')
            .eq('treatment_id', initialData.id)

        if (data && data.length > 0) {
            setAppliedTechniques(data.map(u => ({
                id: u.id,
                technique_id: u.technique_id,
                technique_name: u.technique_name || '',
                body_zone: u.body_zone || ''
            })))
        }
    }

    // Filter injuries for selected player
    const playerInjuries = activeInjuries.filter(i => i.player_id === formData.player_id)

    const addTechniqueRow = () => {
        setAppliedTechniques([...appliedTechniques, { technique_id: null, technique_name: '', body_zone: '' }])
    }

    const removeTechniqueRow = (index: number) => {
        if (appliedTechniques.length === 1) {
            setAppliedTechniques([{ technique_id: null, technique_name: '', body_zone: '' }])
            return
        }
        setAppliedTechniques(appliedTechniques.filter((_, i) => i !== index))
    }

    const updateTechniqueRow = (index: number, field: keyof AppliedTechnique, value: any) => {
        if (value === 'NEW') {
            setIsTechniqueModalOpen(true)
            return
        }

        const newTechniques = [...appliedTechniques]
        if (field === 'technique_id') {
            const tech = physioTechniques.find(t => t.id === value)
            newTechniques[index].technique_id = value
            newTechniques[index].technique_name = tech ? tech.name : ''
        } else {
            (newTechniques[index] as any)[field] = value
        }
        setAppliedTechniques(newTechniques)
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            const { data: { user } } = await supabase.auth.getUser()

            // Calculate primary technique and zone for the treatments table (legacy support)
            const primaryTech = appliedTechniques[0]

            const payload = {
                ...formData,
                fisio_id: formData.staff_id || user!.id,
                staff_id: formData.staff_id || null,
                injury_id: formData.treatment_type === 'lesion' ? formData.injury_id : null,
                technique: primaryTech.technique_name,
                body_zone: primaryTech.body_zone
            }

            let treatmentId = initialData?.id;
            let error;

            if (treatmentId) {
                const { error: updateError } = await supabase.from('treatments').update(payload).eq('id', treatmentId)
                error = updateError
            } else {
                if (!organizationId) throw new Error('No organization found')
                const { data, error: insertError } = await supabase.from('treatments').insert({ ...payload, organization_id: organizationId }).select().single()
                error = insertError
                if (data) treatmentId = data.id
            }

            if (error) throw error

            // Update techniques used
            if (treatmentId) {
                // Delete missing techs if updating (optional, simpler to just re-insert)
                if (initialData?.id) {
                    await supabase.from('treatment_techniques').delete().eq('treatment_id', treatmentId)
                }

                const techPayloads = appliedTechniques
                    .filter(t => t.technique_name || t.technique_id)
                    .map(t => ({
                        treatment_id: treatmentId,
                        technique_id: t.technique_id,
                        technique_name: t.technique_name,
                        body_zone: t.body_zone
                    }))

                if (techPayloads.length > 0) {
                    const { error: techError } = await supabase.from('treatment_techniques').insert(techPayloads)
                    if (techError) throw techError
                }
            }

            router.refresh()
            if (onSuccess) onSuccess()
            else alert(initialData ? t('treatments.form.updated_success') : t('treatments.form.created_success'))

        } catch (error: any) {
            alert(t('common.error') + ': ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async () => {
        if (!initialData?.id) return
        if (!confirm(t('treatments.form.confirm_delete'))) return

        setLoading(true)
        try {
            const { error } = await supabase.from('treatments').delete().eq('id', initialData.id)
            if (error) throw error

            router.refresh()
            if (onSuccess) onSuccess()
        } catch (error: any) {
            alert(t('common.error') + ': ' + error.message)
            setLoading(false)
        }
    }

    return (
        <>
            <form onSubmit={handleSubmit} className="space-y-6">
                <fieldset disabled={readOnly} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-muted/5 p-6 rounded-[2rem] border border-border/30">
                        {/* Date */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.date_label')}</label>
                            <input
                                type="date"
                                value={formData.treatment_date}
                                onChange={(e) => setFormData({ ...formData, treatment_date: e.target.value })}
                                className="input h-12 bg-white/50 dark:bg-zinc-900/50 border-border/50 font-bold"
                                required
                            />
                        </div>

                        {/* Time */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.time_label')}</label>
                            <input
                                type="time"
                                value={formData.treatment_time}
                                onChange={(e) => setFormData({ ...formData, treatment_time: e.target.value })}
                                className="input h-12 bg-white/50 dark:bg-zinc-900/50 border-border/50 font-bold"
                                required
                            />
                        </div>

                        {/* Intensity */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.intensity_label')}</label>
                            <select
                                value={formData.intensity || 'media'}
                                onChange={(e) => setFormData({ ...formData, intensity: e.target.value })}
                                className="input h-12 bg-white/50 dark:bg-zinc-900/50 border-border/50 font-bold"
                            >
                                <option value="baja">{t('treatments.intensity.low')}</option>
                                <option value="media">{t('treatments.intensity.medium')}</option>
                                <option value="alta">{t('treatments.intensity.high')}</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                        {/* 1. Player */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.player_label')}</label>
                            <select
                                value={formData.player_id || ''}
                                onChange={(e) => setFormData({ ...formData, player_id: e.target.value, injury_id: null })}
                                className="input h-12 bg-muted/20 border-border/50 font-bold"
                                required
                            >
                                <option value="">{t('treatments.form.select_player')}</option>
                                {players.map((player) => (
                                    <option key={player.id} value={player.id}>
                                        {player.name} #{player.number || '—'}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Staff Selection */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.physiotherapist_label')}</label>
                            <select
                                value={formData.staff_id || ''}
                                onChange={(e) => setFormData({ ...formData, staff_id: e.target.value })}
                                className="input h-12 bg-muted/20 border-border/50 font-bold"
                            >
                                <option value="">-- {t('treatments.form.select_physio')} --</option>
                                {staffList
                                    .filter(s => s.role?.toLowerCase().includes('fisio'))
                                    .map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.first_name} {s.last_name}
                                        </option>
                                    ))}
                            </select>
                        </div>

                        {/* 2. Treatment Type */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.treatment_type_label')}</label>
                            <select
                                value={formData.treatment_type || 'preventivo'}
                                onChange={(e) => setFormData({ ...formData, treatment_type: e.target.value, injury_id: null })}
                                className="input h-12 bg-muted/20 border-border/50 font-bold"
                                required
                            >
                                <option value="preventivo">{t('treatments.types.preventive')}</option>
                                <option value="lesion">{t('treatments.types.injury')}</option>
                            </select>
                        </div>

                        {/* Momento */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.momento')}</label>
                            <select
                                value={formData.momento}
                                onChange={(e) => setFormData({ ...formData, momento: e.target.value })}
                                className="input h-12 bg-muted/20 border-border/50 font-bold"
                            >
                                <option value="pre">{t('treatments.form.momento_options.pre')}</option>
                                <option value="post">{t('treatments.form.momento_options.post')}</option>
                            </select>
                        </div>

                        {/* Lugar */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.lugar')}</label>
                            <select
                                value={formData.lugar}
                                onChange={(e) => setFormData({ ...formData, lugar: e.target.value })}
                                className="input h-12 bg-muted/20 border-border/50 font-bold"
                            >
                                {['Abegondo', 'Hotel', 'Otro'].map(opt => (
                                    <option key={opt} value={opt}>{t(`treatments.form.lugar_options.${opt.toLowerCase()}` as any) || opt}</option>
                                ))}
                            </select>
                        </div>

                        {/* Laborable */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.laborable')}</label>
                            <select
                                value={formData.laborable}
                                onChange={(e) => setFormData({ ...formData, laborable: e.target.value })}
                                className="input h-12 bg-muted/20 border-border/50 font-bold"
                            >
                                <option value="si">{t('treatments.form.laborable_options.si')}</option>
                                <option value="dia libre">{t('treatments.form.laborable_options.no')}</option>
                            </select>
                        </div>

                        {/* 3. Injury Link (Conditional) */}
                        {formData.treatment_type === 'lesion' && (
                            <>
                                <div className="bg-red-500/5 p-5 rounded-[1.5rem] border border-red-500/10 animate-in slide-in-from-top-2 duration-300">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-red-500/60 ml-1 mb-2 block">{t('treatments.form.injury_label')}</label>
                                    <select
                                        value={formData.injury_id || ''}
                                        onChange={(e) => setFormData({ ...formData, injury_id: e.target.value })}
                                        className="input h-12 bg-white/50 dark:bg-zinc-900/50 border-red-500/20 focus:ring-red-500/20 focus:border-red-500 font-bold text-red-700 dark:text-red-400"
                                        required
                                    >
                                        <option value="">-- {t('treatments.form.select_injury')} --</option>
                                        {playerInjuries.map((injury) => (
                                            <option key={injury.id} value={injury.id}>
                                                {injury.diagnosis} ({new Date(injury.injury_date).toLocaleDateString()})
                                            </option>
                                        ))}
                                    </select>
                                    {playerInjuries.length === 0 && formData.player_id && (
                                        <p className="text-[10px] font-black uppercase tracking-wider text-red-500 mt-2 ml-1 animate-pulse">{t('treatments.form.no_injuries')}</p>
                                    )}
                                </div>

                                <div className="bg-emerald-500/5 p-5 rounded-[1.5rem] border border-emerald-500/10 animate-in slide-in-from-top-2 duration-300">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-emerald-500/60 ml-1 mb-2 block flex items-center gap-2">
                                        <Target className="w-3 h-3" /> {t('session_form.session_phase') || 'Fase sesión'}
                                    </label>
                                    <select
                                        value={formData.phase}
                                        onChange={e => setFormData({ ...formData, phase: e.target.value })}
                                        className="input h-12 bg-white/50 dark:bg-zinc-900/50 border-emerald-500/20 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-emerald-700 dark:text-emerald-400"
                                    >
                                        <option value="">{t('session_form.phase_select') || 'No definida'}</option>
                                        {phases.map(p => (
                                            <option key={p.id} value={getTranslatedName(p)}>
                                                {getTranslatedName(p)}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Techniques List */}
                    <div className="space-y-4 pt-4">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xs font-black uppercase tracking-[0.2em] text-primary/60 italic flex items-center gap-2">
                                <Activity className="w-4 h-4" />
                                {t('treatments.form.technique_list_title')}
                            </h3>
                            <button
                                type="button"
                                onClick={addTechniqueRow}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-black text-[9px] uppercase tracking-widest hover:bg-primary hover:text-white transition-all shadow-sm active:scale-95"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                {t('treatments.form.add_technique')}
                            </button>
                        </div>

                        <div className="space-y-3">
                            {appliedTechniques.map((row, idx) => (
                                <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 bg-muted/10 rounded-2xl border border-border/30 relative group animate-in zoom-in-95 duration-200">
                                    <div className="md:col-span-5 space-y-1">
                                        <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 ml-1">{t('treatments.form.technique_label')}</label>
                                        <select
                                            value={row.technique_id || ''}
                                            onChange={(e) => updateTechniqueRow(idx, 'technique_id', e.target.value)}
                                            className="input h-11 bg-background font-bold text-sm"
                                            required
                                        >
                                            <option value="">{t('treatments.form.select_technique')}</option>
                                            {physioTechniques.map(tech => (
                                                <option key={tech.id} value={tech.id}>{tech.name}</option>
                                            ))}
                                            <option value="NEW" className="text-primary font-bold">⭐ + {t('techniques.new_btn')}</option>
                                        </select>
                                    </div>
                                    <div className="md:col-span-5 space-y-1">
                                        <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 ml-1">{t('treatments.form.body_zone_label')}</label>
                                        <select
                                            value={row.body_zone}
                                            onChange={(e) => updateTechniqueRow(idx, 'body_zone', e.target.value)}
                                            className="input h-11 bg-background font-bold text-sm"
                                            required
                                        >
                                            <option value="">{t('treatments.form.select_zone')}</option>
                                            {BODY_ZONES.map((zone) => (
                                                <option key={zone} value={zone}>{t(`common.body_zones.${zone}` as any) || zone}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="md:col-span-2 flex items-end justify-center pb-1">
                                        <button
                                            type="button"
                                            onClick={() => removeTechniqueRow(idx)}
                                            className="w-11 h-11 flex items-center justify-center bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/20 rounded-xl transition-all active:scale-95"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>


                    {/* Notes */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 ml-1">{t('treatments.form.notes_label')}</label>
                        <textarea
                            value={formData.notes || ''}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            className="input min-h-[120px] bg-muted/20 border-border/50 p-4 rounded-[1.25rem] font-medium leading-relaxed resize-none"
                            placeholder={t('treatments.form.notes_placeholder')}
                        />
                    </div>
                </fieldset>

                {!readOnly && (
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-6">
                        {initialData?.id ? (
                            <button
                                type="button"
                                onClick={handleDelete}
                                className="w-full sm:w-auto px-8 py-4 bg-rose-500/10 text-rose-500 border border-rose-500/20 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-rose-500 hover:text-white transition-all active:scale-95"
                                disabled={loading}
                            >
                                {loading ? t('common.loading') : t('treatments.form.delete_btn')}
                            </button>
                        ) : (
                            <div />
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full sm:w-auto px-12 py-5 bg-primary hover:bg-primary/90 text-white rounded-2xl transition-all shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95 font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3"
                        >
                            {loading && <Activity className="w-5 h-5 animate-spin" />}
                            {loading ? t('common.saving') : (initialData ? t('treatments.form.save_changes') : t('treatments.form.save_btn'))}
                        </button>
                    </div>
                )}
            </form>

            {/* New Technique Modal */}
            {isTechniqueModalOpen && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-card rounded-[2rem] shadow-2xl w-full max-w-lg flex flex-col border border-border/50 overflow-hidden">
                        <div className="p-6 bg-primary text-white flex justify-between items-center">
                            <h2 className="text-lg font-black uppercase tracking-widest">{t('techniques.new_title')}</h2>
                            <button onClick={() => setIsTechniqueModalOpen(false)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-xl transition-all">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-8 overflow-y-auto max-h-[70vh] custom-scrollbar">
                            <TechniqueForm
                                onCancel={() => setIsTechniqueModalOpen(false)}
                                onSuccess={() => {
                                    setIsTechniqueModalOpen(false)
                                    loadTechniques()
                                }}
                            />
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}
