'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
    Activity,
    Stethoscope,
    Calendar,
    User,
    FileText,
    Heart,
    AlertCircle,
    Upload,
    CheckCircle2,
    ShieldCheck,
    Plus,
    X,
    ClipboardList,
    Thermometer,
    Zap,
    Save,
    Loader2
} from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useTeamSelection } from '@/hooks/useTeamSelection'
import { createClient } from '@/lib/supabase/client'
import Image from 'next/image'
import { optimizeImage } from '@/lib/utils/media'

// History Portals
import AllergiesPortal from './medical/history/AllergiesPortal'
import MedicationsPortal from './medical/history/MedicationsPortal'
import SurgeriesPortal from './medical/history/SurgeriesPortal'
import ChronicConditionsPortal from './medical/history/ChronicConditionsPortal'
import FamilyHistoryPortal from './medical/history/FamilyHistoryPortal'
import HabitsPortal from './medical/history/HabitsPortal'

interface Player {
    id: string
    name: string
    number: number | null
    photo_url: string | null
}

interface MedicalConsultationFormProps {
    players: Player[]
}

export default function MedicalConsultationForm({ players }: MedicalConsultationFormProps) {
    const supabase = createClient()
    const router = useRouter()
    const searchParams = useSearchParams()
    const editId = searchParams.get('edit' as any)
    const { t } = useI18n()
    const { organizationId } = useOrganizationId()
    const { selectedTeamId } = useTeamSelection()
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [loadingEdit, setLoadingEdit] = useState(false)
    const [step, setStep] = useState(1)

    // Form State
    const [formData, setFormData] = useState({
        player_id: '',
        consultation_date: new Date().toISOString().split('T' as any)[0],
        reason: '',
        urgency: 'baja',
        status: 'pendiente',
        medical_history: {
            diseases: '',
            allergies: '',
            surgeries: '',
            vaccines: '',
            medications: '',
            family_history: ''
        },
        evaluation: {
            professional_notes: '',
            diagnosis: '',
            treatment_plan: '',
            prescriptions: ''
        },
        tests_results: [],
        insurance_info: '',
        consent: false,
        vitals: {
            heart_rate: '',
            blood_pressure: '',
            temperature: '',
            oxygen_saturation: ''
        },
        attachments: [] as string[]
    })

    useEffect(() => {
        if (editId) {
            fetchConsultation(editId)
        }
    }, [editId])

    const fetchConsultation = async (id: string) => {
        setLoadingEdit(true)
        try {
            const { data, error } = await (supabase as any)
                .from('medical_consultations')
                .select('*' as any)
                .eq('id', id)
                .eq('organization_id', organizationId)
                .single()

            if (error) throw error
            if (data) {
                setFormData({
                    player_id: data.player_id,
                    consultation_date: data.consultation_date?.split('T' as any)[0] || new Date().toISOString().split('T' as any)[0],
                    reason: data.reason,
                    urgency: data.urgency,
                    status: data.status,
                    medical_history: data.medical_history || formData.medical_history,
                    evaluation: data.evaluation || formData.evaluation,
                    tests_results: data.tests_results || [],
                    insurance_info: data.insurance_info || '',
                    consent: data.consent || false,
                    vitals: data.vitals || formData.vitals,
                    attachments: data.attachments || []
                })
            }
        } catch (error) {
            console.error('Error fetching consultation:', error)
            alert(t('medical.consultation_form.actions.error_save' as any))
        } finally {
            setLoadingEdit(false)
        }
    }

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files
        if (!files || files.length === 0) return

        const newAttachments = [...formData.attachments]

        for (let i = 0; i < files.length; i++) {
            const file = files[i]

            // Optimize image before upload
            const optimizedFile = await optimizeImage(file)

            const fileExt = optimizedFile.name.split('.' as any).pop()
            const fileName = `${Math.random()}.${fileExt}`
            const filePath = `${fileName}` // Removing the extra folder prefix if it's already in the bucket path

            const { error: uploadError } = await (supabase as any).storage
                .from('medical-attachments')
                .upload(filePath, optimizedFile)

            if (!uploadError) {
                const { data: { publicUrl } } = (supabase as any).storage
                    .from('medical-attachments')
                    .getPublicUrl(filePath)
                newAttachments.push(publicUrl)
            }
        }

        setFormData(prev => ({ ...prev, attachments: newAttachments }))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!formData.player_id || !formData.reason || !formData.consent) {
            alert(t('medical.consultation_form.actions.validation_error' as any))
            return
        }

        setIsSubmitting(true)
        try {
            if (!organizationId) throw new Error('No organization found')

            const payload = {
                player_id: formData.player_id,
                consultation_date: formData.consultation_date,
                reason: formData.reason,
                urgency: formData.urgency,
                status: formData.status,
                medical_history: formData.medical_history,
                evaluation: formData.evaluation,
                tests_results: formData.tests_results,
                insurance_info: formData.insurance_info,
                consent: formData.consent,
                vitals: formData.vitals,
                attachments: formData.attachments,
                organization_id: organizationId,
                team_id: selectedTeamId || null
            }

            if (editId) {
                const { error } = await (supabase as any)
                    .from('medical_consultations')
                    .update(payload)
                    .eq('id', editId)
                if (error) throw error
                alert(t('medical.consultation_form.actions.success_edit' as any))
            } else {
                const { error } = await (supabase as any)
                    .from('medical_consultations')
                    .insert([payload])
                if (error) throw error
                alert(t('medical.consultation_form.actions.success_new' as any))
            }

            router.push('/medical')
            router.refresh()
        } catch (error: any) {
            console.error('Error saving consultation:', error)
            alert(`${t('medical.consultation_form.actions.error_save' as any)}: ${error.message || ''}`)
        } finally {
            setIsSubmitting(false)
        }
    }

    const nextStep = () => setStep(s => Math.min(s + 1, 4))
    const prevStep = () => setStep(s => Math.max(s - 1, 1))

    if (loadingEdit) {
        return (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="w-10 h-10 animate-spin text-primary" />
                <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">{t('medical.consultation_form.actions.loading_edit' as any)}</p>
            </div>
        )
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-12 animate-fade-in mb-20 max-w-4xl mx-auto">
            {/* SECTION 1: PATIENT & VITALS */}
            <div className="space-y-6">
                <div className="card p-8 border-2 border-border shadow-sm">
                    <h3 className="text-xl font-black text-foreground uppercase tracking-tight flex items-center gap-3 mb-6 font-primary text-primary">
                        <User className="w-5 h-5" />
                        {t('medical.consultation_form.steps.patient' as any)}
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-2">
                            <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.consultation_form.fields.player' as any)}</label>
                            <select
                                className="w-full h-14 bg-muted/50 border border-border rounded-2xl px-4 font-bold focus:ring-2 focus:ring-primary/50 outline-none transition-all"
                                value={formData.player_id}
                                onChange={(e) => setFormData(prev => ({ ...prev, player_id: e.target.value }))}
                                required
                            >
                                <option value="">{t('medical.consultation_form.fields.player_placeholder' as any)}</option>
                                {players.map(p => (
                                    <option key={p.id} value={p.id}>{p.name} {p.number ? `(#${p.number})` : ''}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.consultation_form.fields.date' as any)}</label>
                            <div className="relative">
                                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                                <input
                                    type="date"
                                    className="w-full h-14 bg-muted/50 border border-border rounded-2xl pl-12 pr-4 font-bold focus:ring-2 focus:ring-primary/50 outline-none transition-all"
                                    value={formData.consultation_date}
                                    onChange={(e) => setFormData(prev => ({ ...prev, consultation_date: e.target.value }))}
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    {/* Vitals */}
                    <div className="mt-10 p-8 bg-blue-50/30 rounded-3xl border border-blue-100/50">
                        <h4 className="text-sm font-black text-blue-600 uppercase tracking-widest flex items-center gap-2 mb-6">
                            <Heart className="w-4 h-4" />
                            {t('medical.consultation_form.vitals.title' as any)}
                        </h4>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {[
                                { label: t('medical.consultation_form.vitals.heart_rate' as any), key: 'heart_rate', placeholder: '72' },
                                { label: t('medical.consultation_form.vitals.blood_pressure' as any), key: 'blood_pressure', placeholder: '120/80' },
                                { label: t('medical.consultation_form.vitals.temperature' as any), key: 'temperature', placeholder: '36.5' },
                                { label: t('medical.consultation_form.vitals.oxygen' as any), key: 'oxygen_saturation', placeholder: '98' }
                            ].map(field => (
                                <div key={field.key} className="space-y-1">
                                    <label className="text-[10px] font-bold text-blue-400 uppercase tracking-tighter">{field.label}</label>
                                    <input
                                        placeholder={field.placeholder}
                                        className="w-full h-12 bg-white border border-blue-100 rounded-xl px-4 text-sm font-bold focus:ring-2 focus:ring-blue-500/20 outline-none"
                                        value={((formData.vitals as any)[field.key])}
                                        onChange={(e) => setFormData(prev => ({ ...prev, vitals: { ...prev.vitals, [field.key]: e.target.value } }))}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* SECTION 2: EVALUATION */}
            <div className="space-y-6">
                <div className="card p-8 border-2 border-border shadow-sm space-y-8">
                    <h3 className="text-xl font-black text-foreground uppercase tracking-tight flex items-center gap-3 font-primary text-rose-500">
                        <Stethoscope className="w-5 h-5" />
                        {t('medical.consultation_form.steps.evaluation' as any)}
                    </h3>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.consultation_form.fields.reason' as any)}</label>
                            <textarea
                                placeholder={t('medical.consultation_form.fields.reason_placeholder' as any)}
                                className="w-full min-h-[100px] bg-muted/50 border border-border rounded-2xl p-4 font-bold focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                value={formData.reason}
                                onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.consultation_form.fields.diagnosis' as any)}</label>
                                <input
                                    placeholder={t('medical.consultation_form.fields.diagnosis_placeholder' as any)}
                                    className="w-full h-14 bg-muted/50 border border-border rounded-2xl px-4 font-bold focus:ring-2 focus:ring-primary/50 outline-none transition-all"
                                    value={formData.evaluation.diagnosis}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        evaluation: { ...prev.evaluation, diagnosis: e.target.value }
                                    }))}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.consultation_form.fields.notes' as any)}</label>
                                <input
                                    placeholder={t('medical.consultation_form.fields.notes_placeholder' as any)}
                                    className="w-full h-14 bg-muted/50 border border-border rounded-2xl px-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none transition-all"
                                    value={formData.evaluation.professional_notes}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        evaluation: { ...prev.evaluation, professional_notes: e.target.value }
                                    }))}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.consultation_form.fields.treatment_plan' as any)}</label>
                            <textarea
                                placeholder={t('medical.consultation_form.fields.treatment_placeholder' as any)}
                                className="w-full min-h-[120px] bg-muted/50 border border-border rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                value={formData.evaluation.treatment_plan}
                                onChange={(e) => setFormData(prev => ({
                                    ...prev,
                                    evaluation: { ...prev.evaluation, treatment_plan: e.target.value }
                                }))}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* SECTION 3: RELEVANT HISTORY (Optional view) */}
            {formData.player_id && (
                <div className="space-y-6">
                    <div className="card p-8 border-2 border-border shadow-sm space-y-8 bg-slate-50/50">
                        <h3 className="text-xl font-black text-foreground uppercase tracking-tight flex items-center gap-3">
                            <ClipboardList className="w-5 h-5 text-emerald-500" />
                            {t('medical.consultation_form.steps.history' as any)}
                        </h3>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                            <div className="space-y-10">
                                <AllergiesPortal playerId={formData.player_id} organizationId={organizationId || ''} />
                                <MedicationsPortal playerId={formData.player_id} organizationId={organizationId || ''} />
                                <ChronicConditionsPortal playerId={formData.player_id} organizationId={organizationId || ''} />
                            </div>
                            <div className="space-y-10">
                                <SurgeriesPortal playerId={formData.player_id} organizationId={organizationId || ''} />
                                <FamilyHistoryPortal playerId={formData.player_id} organizationId={organizationId || ''} />
                                <HabitsPortal playerId={formData.player_id} organizationId={organizationId || ''} />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* SECTION 4: ATTACHMENTS & CONSENT */}
            <div className="space-y-6">
                <div className="card p-8 border-2 border-border shadow-sm space-y-10">
                    <div>
                        <h3 className="text-xl font-black text-foreground uppercase tracking-tight flex items-center gap-3 mb-6 text-indigo-500">
                            <Upload className="w-5 h-5" />
                            {t('medical.consultation_form.steps.attachments' as any)}
                        </h3>

                        <div className="p-10 border-2 border-dashed border-indigo-100 rounded-[2.5rem] text-center hover:bg-indigo-50/50 transition-all group flex flex-col items-center">
                            <Upload className="w-10 h-10 text-indigo-300 mb-4 group-hover:scale-110 transition-transform" />
                            <p className="text-sm font-bold text-slate-500">{t('medical.consultation_form.attachments.upload_title' as any)}</p>
                            <input type="file" multiple className="hidden" id="file-upload" onChange={handleFileUpload} />
                            <label htmlFor="file-upload" className="mt-6 px-10 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest cursor-pointer shadow-lg transition-all">
                                {t('medical.consultation_form.attachments.select_files' as any)}
                            </label>
                        </div>

                        {formData.attachments.length > 0 && (
                            <div className="mt-8 grid grid-cols-3 md:grid-cols-6 gap-4">
                                {formData.attachments.map((url, idx) => (
                                    <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden border border-border group shadow-sm">
                                        <Image src={url} alt={`${t('medical.consultation_form.attachments.alt_text' as any)} ${idx}`} fill className="object-cover" />
                                        <button
                                            type="button"
                                            onClick={() => setFormData(prev => ({
                                                ...prev,
                                                attachments: prev.attachments.filter((_, i) => i !== idx)
                                            }))}
                                            className="absolute top-2 right-2 p-1.5 bg-black/60 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            <X className="w-3 h-3" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="p-8 bg-emerald-50 border border-emerald-100 rounded-[2rem] flex items-start gap-6">
                        <input
                            type="checkbox"
                            className="w-8 h-8 mt-1 rounded-xl border-emerald-200 text-emerald-600 focus:ring-emerald-500/20"
                            checked={formData.consent}
                            onChange={(e) => setFormData(prev => ({ ...prev, consent: e.target.checked }))}
                            required
                        />
                        <div>
                            <h4 className="font-black text-emerald-800 flex items-center gap-2 uppercase tracking-tight text-sm">
                                <ShieldCheck className="w-5 h-5" />
                                {t('medical.consultation_form.fields.consent_title' as any)}
                            </h4>
                            <p className="text-[11px] text-emerald-700/60 mt-1 leading-relaxed font-medium">
                                {t('medical.consultation_form.fields.consent_text' as any)}
                            </p>
                        </div>
                    </div>

                    {/* Submit Button */}
                    <div className="pt-6">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full flex items-center justify-center gap-4 py-8 bg-primary text-white rounded-[2.5rem] font-black uppercase tracking-[0.2em] shadow-2xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                        >
                            {isSubmitting ? (editId ? t('medical.consultation_form.actions.updating' as any) : t('medical.consultation_form.actions.saving' as any)) : (
                                <>
                                    <Save className="w-6 h-6" />
                                    {editId ? t('medical.consultation_form.actions.save_edit' as any) : t('medical.consultation_form.actions.save_new' as any)}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </form>
    )
}
