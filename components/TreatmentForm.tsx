'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useMethodology } from '@/hooks/useMethodology'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'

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


export default function TreatmentForm({ activeInjuries = [], staffList = [], onSuccess, initialDate, initialData, readOnly = false }: TreatmentFormProps) {
    const { treatments, getTranslatedName } = useMethodology()
    const { t } = useI18n()
    const [players, setPlayers] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        player_id: '',
        staff_id: '',
        technique: '',
        body_zone: '',
        treatment_date: new Date().toISOString().split('T')[0],
        treatment_time: '10:00',
        duration: 30,
        intensity: 'media',
        notes: '',
        treatment_type: 'preventivo', // Default
        injury_id: null as string | null
    })

    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()

    useEffect(() => {
        if (organizationId) {
            loadPlayers()
        }
    }, [organizationId])

    // Load Initial Data or Date
    useEffect(() => {
        if (initialData) {
            setFormData({
                player_id: initialData.player_id || '',
                staff_id: initialData.staff_id || initialData.fisio_id || '',
                technique: initialData.technique || '',
                body_zone: initialData.body_zone || '',
                treatment_date: initialData.treatment_date ? initialData.treatment_date.split('T')[0] : new Date().toISOString().split('T')[0],
                treatment_time: initialData.treatment_time || '10:00',
                duration: initialData.duration || 30,
                intensity: initialData.intensity || 'media',
                notes: initialData.notes || '',
                treatment_type: initialData.treatment_type || 'preventivo',
                injury_id: initialData.injury_id || null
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

    // Filter injuries for selected player
    const playerInjuries = activeInjuries.filter(i => i.player_id === formData.player_id)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            const { data: { user } } = await supabase.auth.getUser()

            const payload = {
                ...formData,
                // Usar el staff seleccionado como fisio responsable, o el usuario actual como fallback
                fisio_id: formData.staff_id || user!.id,
                staff_id: formData.staff_id || null,
                // Ensure injury_id is null if type is preventivo (clean up)
                injury_id: formData.treatment_type === 'lesion' ? formData.injury_id : null
            }

            let error;

            if (initialData?.id) {
                // Update
                const { error: updateError } = await supabase.from('treatments').update(payload).eq('id', initialData.id)
                error = updateError
            } else {
                // Insert
                if (!organizationId) throw new Error('No organization found')
                const { error: insertError } = await supabase.from('treatments').insert({ ...payload, organization_id: organizationId })
                error = insertError
            }

            if (error) throw error

            const now = new Date()
            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
            setFormData({
                player_id: '',
                staff_id: '',
                technique: '',
                body_zone: '',
                treatment_date: today,
                treatment_time: '10:00',
                duration: 30,
                intensity: 'media',
                notes: '',
                treatment_type: 'preventivo',
                injury_id: null
            })

            router.refresh()
            if (onSuccess) onSuccess()
            else alert(initialData ? t('treatments.form.updated_success' as any) : t('treatments.form.created_success' as any))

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
        <form onSubmit={handleSubmit} className="space-y-4">
            <fieldset disabled={readOnly} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                    {/* 1. Player */}
                    <div>
                        <label className="label">{t('treatments.form.player_label')}</label>
                        <select
                            value={formData.player_id || ''}
                            onChange={(e) => setFormData({ ...formData, player_id: e.target.value, injury_id: null })}
                            className="input"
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
                    <div>
                        <label className="label">{t('treatments.form.physiotherapist_label')}</label>
                        <select
                            value={formData.staff_id || ''}
                            onChange={(e) => setFormData({ ...formData, staff_id: e.target.value })}
                            className="input"
                        >
                            <option value="">-- {t('treatments.form.select_physio')} --</option>
                            {staffList
                                .filter(s => s.role?.toLowerCase().includes('fisio'))
                                .map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.first_name} {s.last_name}
                                    </option>
                                ))}
                            {staffList.filter(s => s.role?.toLowerCase().includes('fisio')).length === 0 && (
                                staffList.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.first_name} {s.last_name} ({s.role})
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    {/* 2. Treatment Type */}
                    <div>
                        <label className="label">{t('treatments.form.treatment_type_label')}</label>
                        <select
                            value={formData.treatment_type || 'preventivo'}
                            onChange={(e) => setFormData({ ...formData, treatment_type: e.target.value, injury_id: null })}
                            className="input"
                            required
                        >
                            <option value="preventivo">{t('treatments.types.preventive')}</option>
                            <option value="lesion">{t('treatments.types.injury')}</option>
                        </select>
                    </div>

                    {/* 3. Injury Link (Conditional) */}
                    {formData.treatment_type === 'lesion' && (
                        <div className="md:col-span-2 bg-red-50 p-4 rounded-xl border border-red-100 animate-fade-in">
                            <label className="label text-red-800">{t('treatments.form.injury_label')}</label>
                            <select
                                value={formData.injury_id || ''}
                                onChange={(e) => setFormData({ ...formData, injury_id: e.target.value })}
                                className="input border-red-200 focus:ring-red-500/20 focus:border-red-500"
                                required
                            >
                                <option value="">-- {t('treatments.form.select_injury')} --</option>
                                {playerInjuries.map((injury) => (
                                    <option key={injury.id} value={injury.id}>
                                        {injury.diagnosis} ({new Date(injury.injury_date).toLocaleDateString('es-ES')})
                                    </option>
                                ))}
                            </select>
                            {playerInjuries.length === 0 && formData.player_id && (
                                <p className="text-xs text-red-500 mt-1">{t('treatments.form.no_injuries')}</p>
                            )}
                        </div>
                    )}

                    {/* Technique */}
                    <div>
                        <label className="label">{t('treatments.form.technique_label')}</label>
                        <select
                            value={formData.technique || ''}
                            onChange={(e) => setFormData({ ...formData, technique: e.target.value })}
                            className="input"
                            required
                        >
                            <option value="">{t('treatments.form.select_technique')}</option>
                            {treatments.map((tech) => (
                                <option key={tech.id} value={getTranslatedName(tech)}>{getTranslatedName(tech)}</option>
                            ))}
                        </select>
                    </div>

                    {/* Body Zone */}
                    <div>
                        <label className="label">{t('treatments.form.body_zone_label')}</label>
                        <select
                            value={formData.body_zone || ''}
                            onChange={(e) => setFormData({ ...formData, body_zone: e.target.value })}
                            className="input"
                            required
                        >
                            <option value="">{t('treatments.form.select_zone')}</option>
                            {BODY_ZONES.map((zone) => (
                                <option key={zone} value={zone}>{t(`common.body_zones.${zone}` as any)}</option>
                            ))}
                        </select>
                    </div>

                    {/* Date */}
                    <div>
                        <label className="label">{t('treatments.form.date_label')}</label>
                        <input
                            type="date"
                            value={formData.treatment_date}
                            onChange={(e) => setFormData({ ...formData, treatment_date: e.target.value })}
                            className="input"
                            required
                        />
                    </div>

                    {/* Time */}
                    <div>
                        <label className="label">{t('treatments.form.time_label')}</label>
                        <input
                            type="time"
                            value={formData.treatment_time}
                            onChange={(e) => setFormData({ ...formData, treatment_time: e.target.value })}
                            className="input"
                            required
                        />
                    </div>

                    {/* Duration */}
                    <div>
                        <label className="label">{t('treatments.form.duration_label')}</label>
                        <input
                            type="number"
                            value={formData.duration}
                            onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) })}
                            className="input"
                            min="5"
                            step="5"
                        />
                    </div>

                    {/* Intensity */}
                    <div>
                        <label className="label">{t('treatments.form.intensity_label')}</label>
                        <select
                            value={formData.intensity || 'media'}
                            onChange={(e) => setFormData({ ...formData, intensity: e.target.value })}
                            className="input"
                        >
                            <option value="baja">{t('treatments.intensity.low')}</option>
                            <option value="media">{t('treatments.intensity.medium')}</option>
                            <option value="alta">{t('treatments.intensity.high')}</option>
                        </select>
                    </div>
                </div>

                {/* Notes */}
                <div>
                    <label className="label">{t('treatments.form.notes_label')}</label>
                    <textarea
                        value={formData.notes || ''}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        className="input min-h-[100px]"
                        placeholder={t('treatments.form.notes_placeholder')}
                    />
                </div>
            </fieldset>

            {!readOnly && (
                <div className="flex justify-between items-center pt-4">
                    {initialData?.id ? (
                        <button
                            type="button"
                            onClick={handleDelete}
                            className="btn bg-red-50 text-red-600 hover:bg-red-100 border-red-200"
                            disabled={loading}
                        >
                            {loading ? t('common.loading') : t('treatments.form.delete_btn')}
                        </button>
                    ) : (
                        <div /> /* Spacer */
                    )}

                    <button type="submit" disabled={loading} className="w-full md:w-auto bg-primary hover:bg-primary text-white px-10 py-4 h-14 rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-lg">
                        {loading ? t('common.saving') : (initialData ? t('treatments.form.save_changes' as any) : t('treatments.form.save_btn'))}
                    </button>
                </div>
            )}
        </form>
    )
}
