'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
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
    Save
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Image from 'next/image'
import { optimizeImage } from '@/lib/utils/media'
import { useOrganizationId } from '@/hooks/useOrganizationId'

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
    const router = useRouter()
    const supabase = createClient()
    const { organizationId } = useOrganizationId()
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [step, setStep] = useState(1)

    // Form State
    const [formData, setFormData] = useState({
        player_id: '',
        consultation_date: new Date().toISOString().split('T')[0],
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

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files
        if (!files || files.length === 0) return

        const newAttachments = [...formData.attachments]

        for (let i = 0; i < files.length; i++) {
            const file = files[i]

            // Optimize image before upload
            const optimizedFile = await optimizeImage(file)

            const fileExt = optimizedFile.name.split('.').pop()
            const fileName = `${Math.random()}.${fileExt}`
            const filePath = `${fileName}` // Removing the extra folder prefix if it's already in the bucket path

            const { error: uploadError } = await supabase.storage
                .from('medical-attachments')
                .upload(filePath, optimizedFile)

            if (!uploadError) {
                const { data: { publicUrl } } = supabase.storage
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
            alert('Por favor, selecciona un jugador, indica el motivo y acepta el consentimiento.')
            return
        }

        setIsSubmitting(true)
        try {
            if (!organizationId) throw new Error('No organization found')
            const { error } = await supabase.from('medical_consultations').insert([{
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
                organization_id: organizationId
            }])

            if (error) throw error

            router.push('/injuries')
            router.refresh()
        } catch (error: any) {
            console.error('Error saving consultation:', error)
            alert(`Error al guardar la consulta: ${error.message || 'Error desconocido'}. Verifica los permisos.`)
        } finally {
            setIsSubmitting(false)
        }
    }

    const nextStep = () => setStep(s => Math.min(s + 1, 4))
    const prevStep = () => setStep(s => Math.max(s - 1, 1))

    return (
        <form onSubmit={handleSubmit} className="space-y-8 animate-fade-in mb-20">
            {/* Multi-step indicator */}
            <div className="flex justify-between items-center mb-10">
                {[1, 2, 3, 4].map(s => (
                    <div key={s} className="flex items-center">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all ${step >= s ? 'bg-primary text-white shadow-lg shadow-primary/50/20' : 'bg-muted text-muted-foreground'}`}>
                            {s}
                        </div>
                        {s < 4 && <div className={`w-12 h-1 mx-2 rounded-full ${step > s ? 'bg-primary' : 'bg-muted'}`} />}
                    </div>
                ))}
            </div>

            {/* STEP 1: PATIENT & VITALS */}
            {step === 1 && (
                <div className="space-y-6 animate-slide-up">
                    <div className="card p-8 border-2 border-border shadow-sm">
                        <h3 className="text-xl font-black text-foreground uppercase tracking-tight flex items-center gap-3 mb-6">
                            <User className="text-primary" />
                            Selección de Jugador y Ficha Básica
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Jugador</label>
                                <select
                                    className="w-full h-14 bg-muted/50 border border-border rounded-2xl px-4 font-bold focus:ring-2 focus:ring-primary/50 outline-none transition-all"
                                    value={formData.player_id}
                                    onChange={(e) => setFormData(prev => ({ ...prev, player_id: e.target.value }))}
                                    required
                                >
                                    <option value="">Selecciona un jugador...</option>
                                    {players.map(p => (
                                        <option key={p.id} value={p.id}>{p.name} {p.number ? `(#${p.number})` : ''}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Fecha</label>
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

                        {/* Quick Vitals Section */}
                        <div className="mt-10 p-6 bg-primary/5/30 rounded-3xl border border-blue-100/50">
                            <h4 className="text-sm font-black text-primary uppercase tracking-widest flex items-center gap-2 mb-6">
                                <Heart className="w-4 h-4" />
                                Constantes Vitales (Opcional)
                            </h4>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-primary/70 uppercase">Frecuencia (ppm)</label>
                                    <input
                                        placeholder="72"
                                        className="w-full h-12 bg-white border border-blue-100 rounded-xl px-4 text-sm font-bold focus:ring-2 focus:ring-primary/50 outline-none"
                                        value={formData.vitals.heart_rate}
                                        onChange={(e) => setFormData(prev => ({ ...prev, vitals: { ...prev.vitals, heart_rate: e.target.value } }))}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-primary/70 uppercase">Tensión (mmHg)</label>
                                    <input
                                        placeholder="120/80"
                                        className="w-full h-12 bg-white border border-blue-100 rounded-xl px-4 text-sm font-bold focus:ring-2 focus:ring-primary/50 outline-none"
                                        value={formData.vitals.blood_pressure}
                                        onChange={(e) => setFormData(prev => ({ ...prev, vitals: { ...prev.vitals, blood_pressure: e.target.value } }))}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-primary/70 uppercase">Temperatura (°C)</label>
                                    <input
                                        placeholder="36.5"
                                        className="w-full h-12 bg-white border border-blue-100 rounded-xl px-4 text-sm font-bold focus:ring-2 focus:ring-primary/50 outline-none"
                                        value={formData.vitals.temperature}
                                        onChange={(e) => setFormData(prev => ({ ...prev, vitals: { ...prev.vitals, temperature: e.target.value } }))}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-primary/70 uppercase">Saturación (%)</label>
                                    <input
                                        placeholder="98"
                                        className="w-full h-12 bg-white border border-blue-100 rounded-xl px-4 text-sm font-bold focus:ring-2 focus:ring-primary/50 outline-none"
                                        value={formData.vitals.oxygen_saturation}
                                        onChange={(e) => setFormData(prev => ({ ...prev, vitals: { ...prev.vitals, oxygen_saturation: e.target.value } }))}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end pt-4">
                        <button type="button" onClick={nextStep} className="px-10 py-4 bg-primary text-white rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-primary transition-all shadow-lg hover:scale-105 active:scale-95">
                            Siguiente Paso
                        </button>
                    </div>
                </div>
            )}

            {/* STEP 2: REASON & EVALUATION */}
            {step === 2 && (
                <div className="space-y-6 animate-slide-up">
                    <div className="card p-8 border-2 border-border shadow-sm space-y-8">
                        <div>
                            <h3 className="text-xl font-black text-foreground uppercase tracking-tight flex items-center gap-3 mb-6">
                                <AlertCircle className="text-rose-500" />
                                Motivo y Evaluación Médica
                            </h3>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Motivo de la Consulta *</label>
                                <textarea
                                    placeholder="Describe los síntomas y el problema actual..."
                                    className="w-full min-h-[120px] bg-muted/50 border border-border rounded-2xl p-4 font-bold focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                    value={formData.reason}
                                    onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))}
                                    required
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Notas Profesionales</label>
                                <textarea
                                    className="w-full min-h-[100px] bg-muted/50 border border-border rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                    value={formData.evaluation.professional_notes}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        evaluation: { ...prev.evaluation, professional_notes: e.target.value }
                                    }))}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Diagnóstico (si aplica)</label>
                                <input
                                    className="w-full h-14 bg-muted/50 border border-border rounded-2xl px-4 font-bold focus:ring-2 focus:ring-primary/50 outline-none transition-all"
                                    value={formData.evaluation.diagnosis}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        evaluation: { ...prev.evaluation, diagnosis: e.target.value }
                                    }))}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Plan de Tratamiento y Recetas</label>
                            <textarea
                                placeholder="Indicaciones, medicación prescrita, reposo..."
                                className="w-full min-h-[100px] bg-muted/50 border border-border rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                value={formData.evaluation.treatment_plan}
                                onChange={(e) => setFormData(prev => ({
                                    ...prev,
                                    evaluation: { ...prev.evaluation, treatment_plan: e.target.value }
                                }))}
                            />
                        </div>
                    </div>

                    <div className="flex justify-between pt-4">
                        <button type="button" onClick={prevStep} className="px-8 py-4 border-2 border-border text-muted-foreground rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-muted transition-all">
                            Atrás
                        </button>
                        <button type="button" onClick={nextStep} className="px-10 py-4 bg-primary text-white rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-primary transition-all shadow-lg hover:scale-105 active:scale-95">
                            Siguiente Paso
                        </button>
                    </div>
                </div>
            )}

            {/* STEP 3: MEDICAL HISTORY */}
            {step === 3 && (
                <div className="space-y-6 animate-slide-up">
                    <div className="card p-8 border-2 border-border shadow-sm space-y-8">
                        <h3 className="text-xl font-black text-foreground uppercase tracking-tight flex items-center gap-3 mb-6">
                            <ClipboardList className="text-emerald-500" />
                            Antecedentes e Historial Clínico
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Alergias</label>
                                <textarea
                                    className="w-full min-h-[80px] bg-muted/50 border border-border rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                    value={formData.medical_history.allergies}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        medical_history: { ...prev.medical_history, allergies: e.target.value }
                                    }))}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Medicación Actual</label>
                                <textarea
                                    className="w-full min-h-[80px] bg-muted/50 border border-border rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                    value={formData.medical_history.medications}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        medical_history: { ...prev.medical_history, medications: e.target.value }
                                    }))}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Enfermedades Previas</label>
                                <textarea
                                    className="w-full min-h-[80px] bg-muted/50 border border-border rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                    value={formData.medical_history.diseases}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        medical_history: { ...prev.medical_history, diseases: e.target.value }
                                    }))}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Cirugías</label>
                                <textarea
                                    className="w-full min-h-[80px] bg-muted/50 border border-border rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                    value={formData.medical_history.surgeries}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        medical_history: { ...prev.medical_history, surgeries: e.target.value }
                                    }))}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Antecedentes Familiares Relevantes</label>
                            <textarea
                                className="w-full min-h-[80px] bg-muted/50 border border-border rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-primary/50 outline-none transition-all resize-none"
                                value={formData.medical_history.family_history}
                                onChange={(e) => setFormData(prev => ({
                                    ...prev,
                                    medical_history: { ...prev.medical_history, family_history: e.target.value }
                                }))}
                            />
                        </div>
                    </div>

                    <div className="flex justify-between pt-4">
                        <button type="button" onClick={prevStep} className="px-8 py-4 border-2 border-border text-muted-foreground rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-muted transition-all">
                            Atrás
                        </button>
                        <button type="button" onClick={nextStep} className="px-10 py-4 bg-primary text-white rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-primary transition-all shadow-lg hover:scale-105 active:scale-95">
                            Siguiente Paso
                        </button>
                    </div>
                </div>
            )}

            {/* STEP 4: TESTS, INSURANCE & CONSENT */}
            {step === 4 && (
                <div className="space-y-6 animate-slide-up">
                    <div className="card p-8 border-2 border-border shadow-sm space-y-8">
                        <div>
                            <h3 className="text-xl font-black text-foreground uppercase tracking-tight flex items-center gap-3 mb-6">
                                <Upload className="text-indigo-500" />
                                Pruebas y Documentación
                            </h3>

                            <div className="p-10 border-2 border-dashed border-muted rounded-3xl text-center hover:bg-muted/30 transition-all group flex flex-col items-center">
                                <Upload className="w-12 h-12 text-muted-foreground mb-4 group-hover:scale-110 transition-transform" />
                                <p className="text-sm font-bold text-muted-foreground">Arrastra o selecciona informes médicos, analíticas o radiografías</p>
                                <input
                                    type="file"
                                    multiple
                                    className="hidden"
                                    id="file-upload"
                                    onChange={handleFileUpload}
                                />
                                <label htmlFor="file-upload" className="mt-6 px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer shadow-lg transition-all">
                                    Seleccionar Archivos
                                </label>
                            </div>

                            {formData.attachments.length > 0 && (
                                <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                                    {formData.attachments.map((url, idx) => (
                                        <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-border group">
                                            <Image src={url} alt={`Adjunto ${idx}`} fill className="object-cover" />
                                            <button
                                                type="button"
                                                onClick={() => setFormData(prev => ({
                                                    ...prev,
                                                    attachments: prev.attachments.filter((_, i) => i !== idx)
                                                }))}
                                                className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Información de Seguro</label>
                                <input
                                    placeholder="Nº de póliza, compañía..."
                                    className="w-full h-14 bg-muted/50 border border-border rounded-2xl px-4 font-bold focus:ring-2 focus:ring-primary/50 outline-none transition-all"
                                    value={formData.insurance_info}
                                    onChange={(e) => setFormData(prev => ({ ...prev, insurance_info: e.target.value }))}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-muted-foreground uppercase tracking-widest pl-1">Urgencia</label>
                                <select
                                    className={`w-full h-14 border rounded-2xl px-4 font-bold outline-none transition-all ${formData.urgency === 'alta' ? 'bg-rose-50 border-rose-200 text-rose-700 focus:ring-rose-500' :
                                        formData.urgency === 'media' ? 'bg-amber-50 border-amber-200 text-amber-700 focus:ring-amber-500' :
                                            'bg-emerald-50 border-emerald-200 text-emerald-700 focus:ring-emerald-500'
                                        }`}
                                    value={formData.urgency}
                                    onChange={(e) => setFormData(prev => ({ ...prev, urgency: e.target.value }))}
                                >
                                    <option value="baja">Urgencia Baja</option>
                                    <option value="media">Urgencia Media</option>
                                    <option value="alta">Urgencia ALTA</option>
                                </select>
                            </div>
                        </div>

                        <div className="p-6 bg-slate-50 rounded-3xl border border-slate-200">
                            <label className="flex items-start gap-4 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="w-6 h-6 mt-1 rounded-lg border-slate-300 text-primary focus:ring-primary/50"
                                    checked={formData.consent}
                                    onChange={(e) => setFormData(prev => ({ ...prev, consent: e.target.checked }))}
                                    required
                                />
                                <div>
                                    <h4 className="font-bold text-slate-800 flex items-center gap-2 uppercase tracking-tight text-sm">
                                        <ShieldCheck className="w-4 h-4 text-primary" />
                                        Consentimiento y Privacidad
                                    </h4>
                                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                        Acepto que los datos aquí registrados son de carácter estrictamente médico y confidencial,
                                        tratados bajo el secreto profesional y de acuerdo con las leyes de protección de datos vigentes.
                                    </p>
                                </div>
                            </label>
                        </div>
                    </div>

                    <div className="flex justify-between pt-4">
                        <button type="button" onClick={prevStep} className="px-8 py-4 border-2 border-border text-muted-foreground rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-muted transition-all">
                            Atrás
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="flex items-center gap-3 px-10 py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-emerald-700 transition-all shadow-lg hover:scale-105 active:scale-95 disabled:opacity-50"
                        >
                            {isSubmitting ? 'Guardando...' : (
                                <>
                                    <Save className="w-5 h-5" />
                                    Finalizar Registro
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </form>
    )
}
