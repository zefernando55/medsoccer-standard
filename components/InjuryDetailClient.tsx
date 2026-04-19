'use client'

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Save, Trash2, Calendar, FileText, Activity, Plus, Stethoscope, Dumbbell, ArrowRight, Printer, TrendingUp, X, ChevronDown, LayoutTemplate, FolderPlus, Download, Edit2 } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import AnatomySelector from './AnatomySelector'
import TreatmentForm from './TreatmentForm'
import { usePermissions } from '@/hooks/usePermissions'
import { PermissionGate } from '@/components/PermissionGate'
import { compressImage } from '@/lib/utils/image-compression'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useMethodology } from '@/hooks/useMethodology'
import { ZONE_OPTIONS } from '@/lib/constants/zones'
import InjuryReport from './injuries/InjuryReport'

interface InjuryDetailClientProps {
    injury: any
    userRole: string
    sessions: any[]
    treatments: any[]
    externalLoad: any[]
    dailyRecovery: any[]
}

export default function InjuryDetailClient({ injury, userRole, sessions, treatments, externalLoad, dailyRecovery }: InjuryDetailClientProps) {
    const supabase = createClient()
    const router = useRouter()
    const { t } = useI18n()
    const { canUpdate, canDelete } = usePermissions()

    const { phases, getTranslatedName, getPhaseColor } = useMethodology()


    const { organizationId } = useOrganizationId()
    const [loading, setLoading] = useState(false)
    const [sessionTab, setSessionTab] = useState<'treatments' | 'readaptation'>('treatments')
    const [showReport, setShowReport] = useState(false)
    const [assessments, setAssessments] = useState<any[]>([])
    const [isTreatmentModalOpen, setIsTreatmentModalOpen] = useState(false)
    const [editingTreatment, setEditingTreatment] = useState<any>(null)
    const [staffList, setStaffList] = useState<any[]>([])

    // Determine if fields should be read-only
    const readOnly = !canUpdate('injuries')

    // Fetch assessments for this player period (Generic + VALD + Strength + Mobility)
    useEffect(() => {
        const fetchAssessments = async () => {
            if (!injury.player_id) return
            const endDateString = injury.actual_recovery_date ? new Date(injury.actual_recovery_date).toISOString() : new Date().toISOString()
            const endDateOnly = endDateString.split('T' as any)[0]
            const startDateOnly = injury.injury_date.split('T' as any)[0]

            // 1. Fetch Generic assessments
            const { data: generic } = await supabase
                .from('assessments')
                .select('*' as any)
                .eq('player_id', injury.player_id)
                .gte('date', startDateOnly)
                .lte('date', endDateString)
                .order('date', { ascending: false })

            // 2. Fetch VALD Tests
            const { data: vald } = await supabase
                .from('vald_tests')
                .select('*' as any)
                .eq('player_id', injury.player_id)
                .gte('test_date', startDateOnly)
                .lte('test_date', endDateOnly)
                .order('test_date', { ascending: false })

            // 3. Fetch Strength Assessments
            const { data: strength } = await supabase
                .from('strength_assessments')
                .select('*' as any)
                .eq('player_id', injury.player_id)
                .gte('date', startDateOnly)
                .lte('date', endDateString)

            // 4. Fetch Mobility Assessments
            const { data: mobility } = await supabase
                .from('mobility_assessments')
                .select('*' as any)
                .eq('player_id', injury.player_id)
                .gte('assessment_date', startDateOnly)
                .lte('assessment_date', endDateOnly)

            const formattedAssessments: any[] = []

            if (generic) {
                formattedAssessments.push(...generic.map((a: any) => ({
                    title: a.title,
                    date: a.date,
                    results: a.results || a.observations,
                    score: a.score,
                    type: 'Generic'
                })))
            }

            if (vald) {
                formattedAssessments.push(...vald.map((v: any) => {
                    const diffValue = v.imbalance_pct !== null && v.imbalance_pct !== undefined ? v.imbalance_pct.toFixed(1) + '%' : '-';
                    const titleStr = v.device ? `VALD: ${v.movement} (${v.device})` : `VALD: ${v.movement}`;
                    const resStr = `Izq: ${v.left_value ?? '-'} | Der: ${v.right_value ?? '-'} | Desbalance: ${diffValue}`;
                    // Simulated score from 0-10 based on symmetry (0% imbalance = 10)
                    let simulatedScore = undefined;
                    if (v.imbalance_pct !== null && v.imbalance_pct !== undefined) {
                        simulatedScore = Math.max(0, Math.min(10, 10 - (Math.abs(v.imbalance_pct) / 2)));
                        simulatedScore = Number(simulatedScore.toFixed(1));
                    }
                    return {
                        title: titleStr,
                        date: v.test_date,
                        results: resStr,
                        score: simulatedScore,
                        type: 'VALD'
                    };
                }))
            }

            if (strength) {
                formattedAssessments.push(...strength.map((s: any) => ({
                    title: `Fuerza: ${s.exercise}`,
                    date: s.date,
                    results: `RM Estimado: ${s.estimated_rm}kg (${s.weight}kg x ${s.reps})`,
                    score: undefined,
                    type: 'Strength'
                })))
            }

            if (mobility) {
                formattedAssessments.push(...mobility.map((m: any) => ({
                    title: `Movilidad General`,
                    date: m.assessment_date,
                    results: `Evolución anotada - Tocar puntas: ${m.toe_touch || '-'} | Extensión global: ${m.global_extension || '-'}`,
                    score: undefined,
                    type: 'Mobility'
                })))
            }

            formattedAssessments.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

            setAssessments(formattedAssessments)
        }
        fetchAssessments()
    }, [injury.player_id, injury.injury_date, injury.actual_recovery_date])

    // Load Staff for forms
    useEffect(() => {
        const loadStaff = async () => {
            if (!organizationId) return
            try {
                const { data } = await supabase
                    .from('staff')
                    .select('id, first_name, last_name, role, photo_url')
                    .eq('organization_id', organizationId)
                    .eq('active', true)
                    .order('first_name')
                if (data) setStaffList(data)
            } catch (err) {
                console.error('Error loading staff:', err)
            }
        }
        loadStaff()
    }, [organizationId])

    // --- ZONE OPTIONS CONSTANT ---

    // Form State
    const [formData, setFormData] = useState<any>({
        diagnosis: injury.diagnosis || '',
        injury_date: injury.injury_date ? injury.injury_date.split('T' as any)[0] : '',
        expected_recovery_date: injury.expected_recovery_date ? injury.expected_recovery_date.split('T' as any)[0] : '', // Keep for DB compatibility if needed, but UI uses prognosis
        actual_recovery_date: injury.actual_recovery_date ? injury.actual_recovery_date.split('T' as any)[0] : '',
        medical_discharge_date: injury.medical_discharge_date ? injury.medical_discharge_date.split('T' as any)[0] : '',
        sport_discharge_date: injury.sport_discharge_date ? injury.sport_discharge_date.split('T' as any)[0] : '',
        competitive_discharge_date: injury.competitive_discharge_date ? injury.competitive_discharge_date.split('T' as any)[0] : '',
        severity: injury.severity || 'leve',
        injury_type: injury.injury_type || 'muscular',
        body_zone: injury.body_zone || '',
        body_zone_point: injury.body_zone_point || null,
        description: injury.description || '',
        treatment_plan: injury.treatment_plan || '',
        mechanism: injury.mechanism || '', // Now "Descripción del mecanismo"
        recovery_criteria: injury.recovery_criteria || { medical: [], sport: [], competitive: [] },
        video_analysis_url: injury.video_analysis_url || '',
        diagnostic_files: injury.diagnostic_files || [],

        // New Fields
        mechanism_type: injury.mechanism_type || 'Contacto',
        prognosis: injury.prognosis || '1-3 días',
        activity_type: injury.activity_type || 'Entrenamiento',
        surface: injury.surface || '',
        recurrence: injury.recurrence || false
    })

    const currentPhaseObj = useMemo(() => {
        const today = new Date().setHours(0, 0, 0, 0);
        if (formData.competitive_discharge_date) {
            const comp = new Date(formData.competitive_discharge_date).setHours(0, 0, 0, 0);
            if (today >= comp) return null;
        }

        let sortOrder = 1; // Default: Phase 1
        if (formData.medical_discharge_date) {
            const med = new Date(formData.medical_discharge_date).setHours(0, 0, 0, 0);
            if (today >= med) sortOrder = 2;
        }
        if (formData.sport_discharge_date) {
            const sport = new Date(formData.sport_discharge_date).setHours(0, 0, 0, 0);
            if (today >= sport) sortOrder = 3;
        }

        if (sessions.length > 0) {
            const latest = [...sessions].sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime())[0];
            const sPhaseName = latest.phase || latest.readaptation_phase;
            const sPhase = phases.find(p =>
                p.name_es === sPhaseName ||
                p.name_en === sPhaseName ||
                getTranslatedName(p) === sPhaseName
            );

            if (sPhase) {
                if (sPhase.sort_order >= sortOrder || sPhase.sort_order === 4) {
                    sortOrder = sPhase.sort_order;
                }
            }
        }

        return phases.find(p => p.sort_order === sortOrder) || phases[0];
    }, [formData, sessions, phases, getTranslatedName]);

    const currentPhaseName = currentPhaseObj ? getTranslatedName(currentPhaseObj) : 'available';
    const currentPhaseColor = currentPhaseName === 'available' ? '#10B981' : getPhaseColor(currentPhaseName);

    // Helper to get phase for a specific date
    const getPhaseForDate = (dateStr: string) => {
        const d = new Date(dateStr)
        const time = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

        // Check competitive discharge
        if (formData.competitive_discharge_date) {
            const cDate = new Date(formData.competitive_discharge_date)
            const comp = new Date(cDate.getFullYear(), cDate.getMonth(), cDate.getDate()).getTime()
            if (time >= comp) return { name: t('players.available' as any), color: '#10B981' };
        }

        let sortOrder = 1; // Default
        if (formData.medical_discharge_date) {
            const mDate = new Date(formData.medical_discharge_date)
            const med = new Date(mDate.getFullYear(), mDate.getMonth(), mDate.getDate()).getTime()
            if (time >= med) sortOrder = 2;
        }
        if (formData.sport_discharge_date) {
            const sDate = new Date(formData.sport_discharge_date)
            const sport = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate()).getTime()
            if (time >= sport) sortOrder = 3;
        }

        // Latest session ON OR BEFORE this date
        const relevantSessions = [...sessions]
            .filter(s => {
                const sd = new Date(s.session_date)
                const stime = new Date(sd.getFullYear(), sd.getMonth(), sd.getDate()).getTime()
                return stime <= time
            })
            .sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime());

        if (relevantSessions.length > 0) {
            const lastSession = relevantSessions[0];
            const sPhaseName = lastSession.phase || lastSession.readaptation_phase;
            const sPhase = phases.find(p =>
                p.name_es === sPhaseName ||
                p.name_en === sPhaseName ||
                getTranslatedName(p) === sPhaseName
            );

            if (sPhase) {
                if (sPhase.sort_order >= sortOrder || sPhase.sort_order === 4) {
                    sortOrder = sPhase.sort_order;
                }
            }
        }

        if (phases.length === 0) return { name: '...', color: '#3B82F6' };

        const phaseObj = phases.find(p => p.sort_order === sortOrder) || phases[0];
        if (!phaseObj) return { name: '...', color: '#3B82F6' };

        const name = getTranslatedName(phaseObj);
        return { name, color: getPhaseColor(name) };
    };

    // Criteria State Local Manager
    const [criteria, setCriteria] = useState<{
        medical: { id: string, label: string, checked: boolean }[],
        sport: { id: string, label: string, checked: boolean }[],
        competitive: { id: string, label: string, checked: boolean }[]
    }>(() => {
        const raw = injury.recovery_criteria
        const empty = { medical: [], sport: [], competitive: [] }
        if (!raw) return empty

        let parsed = raw
        if (typeof raw === 'string') {
            try {
                parsed = JSON.parse(raw)
            } catch {
                return empty
            }
        }

        return {
            medical: Array.isArray(parsed?.medical) ? parsed.medical : [],
            sport: Array.isArray(parsed?.sport) ? parsed.sport : [],
            competitive: Array.isArray(parsed?.competitive) ? parsed.competitive : []
        }
    })

    // Templates State
    const [templates, setTemplates] = useState<any[]>([])
    const [templateToSave, setTemplateToSave] = useState<{ mode: string | null, name: string }>({ mode: null, name: '' })

    // Fetch templates
    useEffect(() => {
        const fetchTemplates = async () => {
            if (!organizationId) return
            const { data } = await supabase
                .from('criteria_templates')
                .select('*' as any)
                .eq('organization_id', organizationId)
                .order('name')
            if (data) setTemplates(data)
        }
        fetchTemplates()
    }, [organizationId])

    // UI States for Media & Criteria Input
    const [newCriteria, setNewCriteria] = useState<{ mode: string | null, text: string }>({ mode: null, text: '' })
    const [uploading, setUploading] = useState(false)
    const [diagIndex, setDiagIndex] = useState(0)
    const [modalContent, setModalContent] = useState<{ url: string, type: 'video' | 'image' } | null>(null)

    // Ensure diagnostic index is valid
    const currentDiag = formData.diagnostic_files[diagIndex]

    // Sync Criteria to FormData
    useEffect(() => {
        setFormData((prev: any) => ({ ...prev, recovery_criteria: criteria }))
    }, [criteria])

    // Memoize progress calculation
    const progress = useMemo(() => {
        if (formData.prognosis === '0 días') return 100
        const med = Array.isArray(criteria.medical) ? criteria.medical : []
        const spt = Array.isArray(criteria.sport) ? criteria.sport : []
        const comp = Array.isArray(criteria.competitive) ? criteria.competitive : []
        const all = [...med, ...spt, ...comp]
        if (all.length === 0) return 0
        const completed = all.filter(c => c.checked).length
        return Math.round((completed / all.length) * 100)
    }, [criteria, formData.prognosis])

    // --- CRITERIA LOGIC ---
    const addCriteria = (type: 'medical' | 'sport' | 'competitive') => {
        if (!newCriteria.text.trim()) return
        const newItem = { id: Date.now().toString(), label: newCriteria.text, checked: false }
        setCriteria(prev => ({
            ...prev,
            [type]: [...(Array.isArray(prev[type]) ? prev[type] : []), newItem]
        }))
        setNewCriteria({ mode: null, text: '' })
    }

    const toggleCriteria = (type: 'medical' | 'sport' | 'competitive', id: string) => {
        const now = new Date().toISOString()
        setCriteria(prev => ({
            ...prev,
            [type]: (prev[type] || []).map(c => c.id === id ? { ...c, checked: !c.checked, updated_at: now } : c)
        }))
    }

    const deleteCriteria = (type: 'medical' | 'sport' | 'competitive', id: string) => {
        setCriteria(prev => ({
            ...prev,
            [type]: (prev[type] || []).filter(c => c.id !== id)
        }))
    }

    const loadTemplate = (type: 'medical' | 'sport' | 'competitive', templateId: string) => {
        const template = templates.find(t => t.id === templateId)
        if (!template) return

        if (criteria[type].length > 0) {
            if (!confirm(t('injuries.form.criteria.confirm_overwrite' as any))) return
        }

        const newCriteriaItems = template.criteria.map((label: string) => ({
            id: Math.random().toString(36).substring(7),
            label,
            checked: false
        }))

        setCriteria(prev => ({
            ...prev,
            [type]: newCriteriaItems
        }))
    }

    const saveAsTemplate = async (type: 'medical' | 'sport' | 'competitive') => {
        if (!templateToSave.name.trim()) return
        if (!organizationId) return

        const criteriaList = criteria[type].map(c => c.label)

        try {
            const { error } = await supabase
                .from('criteria_templates')
                .insert({
                    organization_id: organizationId,
                    name: templateToSave.name,
                    type,
                    criteria: criteriaList
                })

            if (error) throw error

            const { data } = await supabase
                .from('criteria_templates')
                .select('*' as any)
                .eq('organization_id', organizationId)
                .order('name')
            if (data) setTemplates(data)

            setTemplateToSave({ mode: null, name: '' })
            alert(t('injuries.form.criteria.template_saved' as any))
        } catch (error: any) {
            console.error('Error saving template:', error)
            alert(`Error al guardar plantilla: ${error.message}`)
        }
    }


    // --- UPLOAD HANDLER ---
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'video_analysis' | 'diagnostic') => {
        if (!e.target.files || e.target.files.length === 0) return

        const file = e.target.files[0]

        // Límite de Supabase Free Plan es 50MB
        const MAX_SIZE = 50 * 1024 * 1024;
        if (file.size > MAX_SIZE) {
            alert(t('common.file_too_large' as any) || `El archivo es demasiado grande (${(file.size / 1024 / 1024).toFixed(1)}MB). El tamaño máximo permitido es 50MB.`);
            // Limpiar el input para que pueda volver a elegir
            e.target.value = '';
            return;
        }

        const isImage = file.type.startsWith('image')

        setUploading(true)
        try {
            let fileToUpload = file

            // Apply compression if it's an image
            if (isImage) {
                fileToUpload = await compressImage(file) as File
            }

            const fileExt = fileToUpload.name.split('.' as any).pop()
            const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`
            const filePath = `${target}/${injury.id}/${fileName}`

            const { error: uploadError } = await supabase.storage
                .from('injury-media')
                .upload(filePath, fileToUpload, {
                    contentType: fileToUpload.type,
                    cacheControl: '3600',
                    upsert: false
                })

            if (uploadError) throw uploadError

            // Get Public URL
            const { data: { publicUrl } } = supabase.storage
                .from('injury-media')
                .getPublicUrl(filePath)

            if (target === 'video_analysis') {
                setFormData((prev: any) => ({ ...prev, video_analysis_url: publicUrl }))
            } else {
                const type = isImage ? 'image' : 'video'
                const newFile = { url: publicUrl, type, name: fileToUpload.name, date: new Date().toISOString() }
                setFormData((prev: any) => ({
                    ...prev,
                    diagnostic_files: [...prev.diagnostic_files, newFile]
                }))
                setDiagIndex(formData.diagnostic_files.length) // Switch to new item
            }
        } catch (error: any) {
            console.error('Upload error:', error)
            alert(`Error al subir: ${error.message}. Asegúrate de que el bucket 'injury-media' exista en Supabase.`)
        } finally {
            setUploading(false)
        }
    }

    // --- SAVE HANDLER ---
    const handleSave = async () => {
        setLoading(true)
        try {
            // Limpiar y preparar payload
            const payload: any = {
                diagnosis: formData.diagnosis,
                injury_date: formData.injury_date || null,
                severity: formData.severity,
                injury_type: formData.injury_type,
                body_zone: formData.body_zone,
                body_zone_point: formData.body_zone_point,
                description: formData.description,
                treatment_plan: formData.treatment_plan,
                mechanism: formData.mechanism,
                recovery_criteria: criteria,
                video_analysis_url: formData.video_analysis_url,
                diagnostic_files: formData.diagnostic_files,
                mechanism_type: formData.mechanism_type,
                prognosis: formData.prognosis,
                activity_type: formData.activity_type,
                surface: formData.surface,
                recurrence: formData.recurrence,
                expected_recovery_date: formData.expected_recovery_date || null,
                actual_recovery_date: formData.actual_recovery_date || null,
                medical_discharge_date: formData.medical_discharge_date || null,
                sport_discharge_date: formData.sport_discharge_date || null,
                competitive_discharge_date: formData.competitive_discharge_date || null
            }

            // Lógica automática de recuperación
            if (formData.prognosis === '0 días') {
                const recoveryDate = formData.injury_date || new Date().toISOString().split('T' as any)[0]
                payload.actual_recovery_date = recoveryDate
                payload.medical_discharge_date = recoveryDate
                payload.sport_discharge_date = recoveryDate
                payload.competitive_discharge_date = recoveryDate
            }

            if (payload.competitive_discharge_date) {
                if (!payload.actual_recovery_date) {
                    payload.actual_recovery_date = payload.competitive_discharge_date
                }
                // Actualizar estado del jugador
                if (injury.player_id) {
                    const { error: pError } = await supabase
                        .from('players')
                        .update({ status: 'disponible' })
                        .eq('id', injury.player_id)
                    if (pError) console.error('Error updating player status:', pError)
                }
            }

            const { error } = await supabase
                .from('injuries')
                .update(payload)
                .eq('id', injury.id)

            if (error) throw error

            // --- AUTO-SAVE DAILY PROGRESS ---
            // Save today's progress percentage automatically
            const today = new Date().toISOString().split('T' as any)[0]
            const dailyData = {
                injury_id: injury.id,
                recovery_date: today,
                recovery_percentage: progress,
                organization_id: injury.organization_id
            }

            // Upsert today's progress
            const { error: dailyError } = await supabase
                .from('injury_recovery_daily')
                .upsert(dailyData, { onConflict: 'injury_id, recovery_date' })

            if (dailyError) console.error('Error saving daily progress:', dailyError)

            alert(t('injuries.form.updated_success' as any))
            router.refresh()
        } catch (error: any) {
            console.error('Detailed Error Saving:', error)
            const errorMsg = error.message || (typeof error === 'object' ? JSON.stringify(error) : String(error))
            alert(`Error al guardar: ${errorMsg}`)
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async () => {
        if (!confirm('¿Estás seguro de eliminar este registro?')) return
        try {
            await supabase.from('injuries').update({ deleted_at: new Date().toISOString() }).eq('id', injury.id)
            router.push('/injuries')
            router.refresh()
        } catch (error) {
            alert(t('injuries.form.delete_error' as any))
        }
    }

    const getFormattedDate = (d: string, options?: Intl.DateTimeFormatOptions) => {
        if (!d) return '-'
        const locale = t('common.locale_date' as any)
        const validLocale = (locale && locale.includes('-')) ? locale : 'es-ES'
        try {
            return new Date(d).toLocaleDateString(validLocale, options)
        } catch (error) {
            return new Date(d).toLocaleDateString('es-ES', options)
        }
    }

    const renderCriteriaSection = (
        title: string,
        type: 'medical' | 'sport' | 'competitive',
        dateField: 'medical_discharge_date' | 'sport_discharge_date' | 'competitive_discharge_date',
        color: string
    ) => {
        const sectionTemplates = templates.filter(t => t.type === type)

        return (
            <div className="border-b border-gray-100 last:border-0 pb-6 mb-6 last:pb-0 last:mb-0">
                <div className="flex flex-col gap-3 mb-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <h4 className={`font-bold ${color} uppercase tracking-wider text-xs`}>{title}</h4>
                            <div className="flex items-center gap-2 bg-muted px-3 py-1 rounded-lg border border-border">
                                <Calendar className="w-3 h-3 text-muted-foreground" />
                                <input
                                    type="date"
                                    className="bg-transparent text-xs font-bold text-gray-700 outline-none w-24"
                                    value={formData[dateField] || ''}
                                    onChange={(e) => setFormData({ ...formData, [dateField]: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            {/* Template Loader */}
                            {sectionTemplates.length > 0 && (
                                <div className="relative group/tpl">
                                    <button className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center hover:bg-slate-200 transition-colors" title={t('injuries.form.criteria.load_template' as any)}>
                                        <Download className="w-4 h-4" />
                                    </button>
                                    <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-border rounded-xl shadow-xl opacity-0 group-hover/tpl:opacity-100 pointer-events-none group-hover/tpl:pointer-events-auto transition-all z-[10]">
                                        <div className="p-2 border-b border-border bg-muted/30"><p className="text-[10px] font-bold uppercase text-muted-foreground">{t('injuries.form.criteria.load_template' as any)}</p></div>
                                        <div className="max-h-40 overflow-y-auto p-1">
                                            {sectionTemplates.map(tpl => (
                                                <button
                                                    key={tpl.id}
                                                    onClick={() => loadTemplate(type, tpl.id)}
                                                    className="w-full text-left px-3 py-2 text-xs hover:bg-muted rounded-md transition-colors truncate font-medium"
                                                >
                                                    {tpl.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Save as Template Toggle */}
                            {criteria[type].length > 0 && (
                                <button
                                    onClick={() => setTemplateToSave({ mode: type, name: '' })}
                                    className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center hover:bg-slate-200 transition-colors"
                                    title={t('injuries.form.criteria.save_template' as any)}
                                >
                                    <FolderPlus className="w-4 h-4" />
                                </button>
                            )}

                            <button
                                onClick={() => setNewCriteria({ mode: type, text: '' })}
                                className="w-8 h-8 rounded-full bg-primary/5 text-primary flex items-center justify-center hover:bg-blue-100 transition-colors"
                                title="Añadir criterio"
                            >
                                <Plus className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Template Saving Input */}
                    {templateToSave.mode === type && (
                        <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100 flex gap-2 animate-fade-in">
                            <input
                                autoFocus
                                type="text"
                                className="flex-1 bg-white border border-blue-200 rounded-lg px-3 py-1 text-xs outline-none focus:ring-2 focus:ring-blue-100"
                                placeholder={t('injuries.form.criteria.template_name_placeholder' as any)}
                                value={templateToSave.name}
                                onChange={(e) => setTemplateToSave({ ...templateToSave, name: e.target.value })}
                                onKeyDown={(e) => e.key === 'Enter' && saveAsTemplate(type)}
                            />
                            <button onClick={() => saveAsTemplate(type)} className="bg-blue-600 text-white px-3 py-1 rounded-lg text-xs font-bold shadow-sm hover:bg-blue-700">{t('common.save' as any)}</button>
                            <button onClick={() => setTemplateToSave({ mode: null, name: '' })} className="text-slate-500 text-xs px-2">{t('common.cancel' as any)}</button>
                        </div>
                    )}
                </div>

                <div className="space-y-2">
                    {criteria[type] && criteria[type].length > 0 ? (
                        criteria[type].map(item => (
                            <div key={item.id} className="flex items-start gap-3 group">
                                <div
                                    onClick={() => toggleCriteria(type, item.id)}
                                    className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer mt-0.5 flex-shrink-0 ${item.checked ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300'}`}
                                >
                                    {item.checked && <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>}
                                </div>
                                <input
                                    type="text"
                                    className={`flex-1 bg-transparent text-sm outline-none border-b border-transparent focus:border-border transition-all ${item.checked ? 'text-muted-foreground line-through' : 'text-gray-700'}`}
                                    value={item.label}
                                    onChange={(e) => {
                                        const newLabel = e.target.value;
                                        setCriteria(prev => ({ ...prev, [type]: prev[type].map(c => c.id === item.id ? { ...c, label: newLabel } : c) }))
                                    }}
                                />
                                <button onClick={() => deleteCriteria(type, item.id)} className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 transition-opacity">
                                    <Trash2 className="w-3 h-3" />
                                </button>
                            </div>
                        ))
                    ) : <p className="text-xs text-muted-foreground italic">{t('injuries.detail.no_criteria' as any)}</p>}
                </div>
                {newCriteria.mode === type && (
                    <div className="mt-2 flex gap-2 animate-fade-in bg-muted p-2 rounded-lg">
                        <input
                            autoFocus
                            type="text"
                            placeholder={t('injuries.detail.new_criteria_placeholder' as any)}
                            className="flex-1 text-sm border-b-2 border-primary/50 outline-none bg-transparent"
                            value={newCriteria.text}
                            onChange={(e) => setNewCriteria({ ...newCriteria, text: e.target.value })}
                            onKeyDown={(e) => e.key === 'Enter' && addCriteria(type)}
                            disabled={readOnly}
                        />
                        <button onClick={() => addCriteria(type)} className="text-primary font-bold text-xs uppercase hover:bg-blue-100 px-2 rounded" disabled={readOnly}>{t('common.add' as any)}</button>
                        <button onClick={() => setNewCriteria({ mode: null, text: '' })} className="text-muted-foreground text-xs uppercase hover:bg-gray-200 px-2 rounded">{t('common.cancel' as any)}</button>
                    </div>
                )}
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-muted/50 pb-20 space-y-6">

            {/* Modal Overlay */}
            {modalContent && (
                <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4 animate-fade-in" onClick={() => setModalContent(null)}>
                    <div className="relative max-w-5xl w-full max-h-[90vh] bg-black rounded-xl overflow-hidden shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-end p-2 bg-black/50 absolute top-0 right-0 z-10 w-full">
                            <button onClick={() => setModalContent(null)} className="text-white bg-black/50 hover:bg-white/20 p-2 rounded-full transition-colors">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                            </button>
                        </div>
                        <div className="flex-1 flex items-center justify-center bg-black">
                            {modalContent.type === 'video' ? (
                                <video src={modalContent.url} controls autoPlay className="max-w-full max-h-[85vh] outline-none" />
                            ) : (
                                <img src={modalContent.url} alt="Full view" className="max-w-full max-h-[85vh] object-contain" />
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* 1. HEADER CARD */}
            <div className="injury-card p-6 justify-between items-center sm:flex shadow-sm rounded-xl border border-border">
                <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white shadow-sm bg-muted/50 flex-shrink-0 relative">
                        {injury.player?.photo_url ? (
                            <img src={injury.player.photo_url} alt={injury.player.name} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gray-200 text-muted-foreground"><Activity className="w-8 h-8 opacity-50" /></div>
                        )}
                    </div>
                    <div>
                        <div className="flex items-center gap-2 mb-0.5"><span className="bg-muted/50 text-muted-foreground/70 text-xs px-2 py-0.5 rounded font-bold">#{injury.player?.number}</span></div>
                        <h1 className="text-xl md:text-2xl font-bold text-foreground leading-none">{injury.player?.name}</h1>
                    </div>
                </div>
                <div className="mt-4 sm:mt-0 text-right w-full sm:w-auto">
                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">{t('injuries.detail.injury_date' as any)}: {getFormattedDate(injury.injury_date, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                    <input
                        type="text"
                        className="text-xl md:text-2xl font-bold text-blue-900 leading-tight mb-3 text-right bg-transparent border-b border-transparent hover:border-blue-200 focus:border-primary/50 outline-none transition-all w-full sm:w-[600px]"
                        value={formData.diagnosis}
                        onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                        placeholder={t('injuries.diagnosis' as any) + '...'}
                    />

                    {formData.prognosis === '0 días' && (
                        <div className="flex justify-end mb-2 animate-fade-in">
                            <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-red-50 border border-red-200 shadow-sm shadow-red-100">
                                <Activity className="w-3 h-3 text-red-500 mr-2" />
                                <span className="text-red-600 font-extrabold text-[10px] uppercase tracking-[0.2em]">
                                    ¡ {t('injuries.form.no_leave' as any)} !
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Readaptation Progress Bar */}
                    <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground/70 mb-1">
                            <span>{t('injuries.detail.progress' as any)}</span>
                            <span className="text-blue-900">{progress}%</span>
                        </div>
                        <div className="w-48 h-2 bg-muted/50 rounded-full overflow-hidden mb-2">
                            <div
                                className={`h-full transition-all duration-500 ease-out rounded-full ${progress < 30 ? 'bg-gradient-to-r from-red-500 to-red-600' :
                                    progress < 70 ? 'bg-gradient-to-r from-yellow-400 to-orange-500' :
                                        'bg-gradient-to-r from-primary/50 to-primary'
                                    }`}
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                        <div
                            className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest text-white shadow-sm flex items-center gap-1.5"
                            style={{ backgroundColor: currentPhaseColor }}
                        >
                            <Activity className="w-3 h-3" />
                            {currentPhaseName === 'available' ? t('players.available' as any) : currentPhaseName}
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. MAIN CONTENT GRID */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                {/* LEFT COL (2/3) */}
                <div className="xl:col-span-2 injury-card p-8 shadow-sm rounded-xl border border-border">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                        {/* Row 1: Date & Activity */}
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.injury_date' as any)}</label>
                            <input type="date" className="w-full border-b border-border focus:border-primary/50 outline-none py-2 text-foreground font-medium bg-transparent transition-colors" value={formData.injury_date} onChange={(e) => setFormData({ ...formData, injury_date: e.target.value })} disabled={readOnly} />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.activity' as any)}</label>
                            <div className="relative">
                                <select
                                    className="w-full border-b border-border focus:border-primary/50 outline-none py-2 text-foreground font-medium bg-transparent appearance-none cursor-pointer"
                                    value={formData.activity_type}
                                    onChange={(e) => setFormData({ ...formData, activity_type: e.target.value })}
                                    disabled={readOnly}
                                >
                                    <option value="Entrenamiento">{t('injuries.form.activity_training' as any)}</option>
                                    <option value="Partido amistoso">{t('injuries.form.activity_friendly' as any)}</option>
                                    <option value="Partido oficial">{t('injuries.form.activity_official' as any)}</option>
                                    <option value="Actividad diaria">{t('injuries.form.activity_daily' as any)}</option>
                                </select>
                            </div>
                        </div>

                        {/* Row 2: Mechanism Type & Description */}
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.mechanism' as any)}</label>
                            <div className="relative">
                                <select
                                    className="w-full border-b border-border focus:border-primary/50 outline-none py-2 text-foreground font-medium bg-transparent appearance-none cursor-pointer"
                                    value={formData.mechanism_type}
                                    onChange={(e) => setFormData({ ...formData, mechanism_type: e.target.value })}
                                    disabled={readOnly}
                                >
                                    <option value="Contacto">{t('injuries.form.contact_direct' as any)}</option>
                                    <option value="No contacto">{t('injuries.form.contact_none' as any)}</option>
                                </select>
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.mechanism_description' as any)}</label>
                            <input type="text" className="w-full border-b border-border focus:border-primary/50 outline-none py-2 text-foreground font-medium bg-transparent transition-colors" placeholder={t('injuries.detail.mechanism_placeholder' as any)} value={formData.mechanism} onChange={(e) => setFormData({ ...formData, mechanism: e.target.value })} disabled={readOnly} />
                        </div>

                        {/* Row 3: Injury Type & Prognosis */}
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.injury_type' as any)}</label>
                            <div className="relative">
                                <select
                                    className="w-full border-b border-border focus:border-primary/50 outline-none py-2 text-foreground font-medium bg-transparent appearance-none cursor-pointer capitalize"
                                    value={formData.injury_type}
                                    onChange={(e) => {
                                        if (e.target.value === 'Otro') setFormData({ ...formData, injury_type: '' })
                                        else setFormData({ ...formData, injury_type: e.target.value })
                                    }}
                                    disabled={readOnly}
                                >
                                    <option value="Muscular">{t('injuries.form.type_muscle' as any)}</option>
                                    <option value="Ligamentosa">{t('injuries.form.type_ligament' as any)}</option>
                                    <option value="Tendinosa">{t('injuries.form.type_tendon' as any)}</option>
                                    <option value="Articular">{t('injuries.form.type_joint' as any)}</option>
                                    <option value="Ósea">{t('injuries.form.type_bone' as any)}</option>
                                    <option value="Otro">{t('injuries.form.type_other' as any)}...</option>
                                </select>
                                {!['Ósea', 'Articular', 'Muscular', 'Tendinosa', 'Ligamentosa'].includes(formData.injury_type) && (
                                    <input
                                        type="text"
                                        placeholder="Especificar otro..."
                                        className="w-full text-sm border-b border-border py-1 text-gray-600 focus:border-primary/50 outline-none animate-fade-in"
                                        value={formData.injury_type}
                                        onChange={(e) => setFormData({ ...formData, injury_type: e.target.value })}
                                        disabled={readOnly}
                                    />
                                )}
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.prognosis' as any)}</label>
                            <div className="relative">
                                <select
                                    className="w-full border-b border-border focus:border-primary/50 outline-none py-2 text-foreground font-medium bg-transparent appearance-none cursor-pointer"
                                    value={formData.prognosis}
                                    onChange={(e) => setFormData({ ...formData, prognosis: e.target.value })}
                                    disabled={readOnly}
                                >
                                    <option value="0 días">0 días</option>
                                    <option value="1-3 días">1-3 días</option>
                                    <option value="4-7 días">4-7 días</option>
                                    <option value="8-21 días">8-21 días</option>
                                    <option value="21-60 días">21-60 días</option>
                                    <option value="+ 60 días">+ 60 días</option>
                                </select>
                            </div>
                        </div>

                        {/* Row 4: Surface & Recurrence */}
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.surface' as any)}</label>
                            <div className="relative">
                                <select
                                    className="w-full border-b border-border focus:border-primary/50 outline-none py-2 text-foreground font-medium bg-transparent transition-colors appearance-none pr-8 cursor-pointer"
                                    value={formData.surface}
                                    onChange={(e) => setFormData({ ...formData, surface: e.target.value })}
                                    disabled={readOnly}
                                >
                                    <option value="" disabled>{t('common.select' as any)}...</option>
                                    <option value="cesped">{t('injuries.detail.surfaces.cesped' as any)}</option>
                                    <option value="sintetico">{t('injuries.detail.surfaces.sintetico' as any)}</option>
                                    <option value="tierra">{t('injuries.detail.surfaces.tierra' as any)}</option>
                                </select>
                                <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.recurrence' as any)}</label>
                            <div className="relative">
                                <select
                                    className="w-full border-b border-border focus:border-primary/50 outline-none py-2 text-foreground font-medium bg-transparent appearance-none cursor-pointer"
                                    value={formData.recurrence ? 'Sí' : 'No'}
                                    onChange={(e) => setFormData({ ...formData, recurrence: e.target.value === 'Sí' })}
                                    disabled={readOnly}
                                >
                                    <option value="No">{t('common.no' as any)}</option>
                                    <option value="Sí">{t('common.yes' as any)}</option>
                                </select>
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.severity' as any)}</label>
                            <div className="relative">
                                <select
                                    className="w-full border-b border-border focus:border-primary/50 outline-none py-2 text-foreground font-medium bg-transparent appearance-none cursor-pointer capitalize"
                                    value={formData.severity}
                                    onChange={(e) => setFormData({ ...formData, severity: e.target.value })}
                                    disabled={readOnly}
                                >
                                    <option value="leve">{t('common.severity_low' as any)}</option>
                                    <option value="moderada">{t('common.severity_moderate' as any)}</option>
                                    <option value="grave">{t('common.severity_high' as any)}</option>
                                    <option value="muy grave">{t('common.severity_very_high' as any)}</option>
                                </select>
                            </div>
                        </div>

                    </div>
                    <div className="mt-8 space-y-2">
                        <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.observations' as any)}</label>
                        <textarea className="w-full border border-border rounded-lg p-4 text-foreground font-medium md:h-24 resize-none focus:ring-2 focus:ring-primary/50/20 focus:border-primary/50 outline-none transition-all font-mono text-sm" placeholder={t('injuries.detail.observations_placeholder' as any)} value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} disabled={readOnly} />
                    </div>
                </div>

                {/* RIGHT COL (1/3): BODY MAP */}
                <div className="xl:col-span-1 injury-card shadow-sm rounded-xl border border-border flex flex-col">
                    <div className="p-6 border-b border-border/50 flex justify-center"><h3 className="font-bold text-foreground">{t('injuries.detail.localization' as any)}</h3></div>
                    <div className="flex-1 p-4 flex flex-col items-center justify-center relative min-h-[400px]">
                        <div className="w-full h-full">
                            <AnatomySelector
                                selectedZone={formData.body_zone}
                                selectedPoint={formData.body_zone_point}
                                onZoneSelect={(z) => setFormData({ ...formData, body_zone: z })}
                                onPointSelect={(p) => setFormData({ ...formData, body_zone_point: p })}
                                readOnly={readOnly}
                            />
                        </div>
                    </div>
                    <div className="p-6 border-t border-border/50 bg-muted/30">
                        <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-2">{t('injuries.detail.specific_zone' as any)}</p>
                        <div className="relative">
                            <select value={formData.body_zone || ''} onChange={(e) => setFormData({ ...formData, body_zone: e.target.value })} className="w-full bg-card border border-border rounded-lg py-2 pl-3 pr-10 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary appearance-none shadow-sm cursor-pointer" disabled={readOnly}>
                                <option value="">{t('injuries.detail.select_zone' as any)}</option>
                                {ZONE_OPTIONS.map((group, idx) => (
                                    <optgroup key={idx} label={group.group}>{group.options.map((opt) => (<option key={opt} value={opt}>{opt}</option>))}</optgroup>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* 3. NEW CRITERIA CARD */}
            <div className="injury-card p-8 shadow-sm rounded-xl border border-border">
                <h3 className="font-bold text-foreground mb-6 flex items-center gap-2">
                    <Stethoscope className="w-5 h-5 text-primary" />
                    {t('injuries.detail.recovery_criteria' as any)}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {renderCriteriaSection(t('injuries.detail.medical_discharge' as any), 'medical', 'medical_discharge_date', 'text-yellow-600')}
                    {renderCriteriaSection(t('injuries.detail.sport_discharge' as any), 'sport', 'sport_discharge_date', 'text-emerald-600')}
                    {renderCriteriaSection(t('injuries.detail.competitive_discharge' as any), 'competitive', 'competitive_discharge_date', 'text-primary')}
                </div>
            </div>

            {/* 4. MEDIA & TESTS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* VIDEO ANALYSIS CARD */}
                <div className="injury-card p-6 shadow-sm rounded-xl border border-border space-y-4">
                    <div className="flex justify-between items-center">
                        <h3 className="font-bold text-blue-900">{t('injuries.detail.video_analysis' as any)}</h3>
                        <label className="w-8 h-8 rounded-full bg-primary/5 text-primary flex items-center justify-center hover:bg-blue-100 transition-colors cursor-pointer" title="Adjuntar archivo">
                            <Plus className="w-5 h-5" />
                            <input type="file" accept="video/*,image/*" className="hidden" onChange={(e) => handleFileUpload(e, 'video_analysis')} disabled={uploading || readOnly} />
                        </label>
                    </div>

                    <div className="aspect-video bg-[#0f172a] rounded-lg overflow-hidden relative group">
                        {formData.video_analysis_url ? (
                            <>
                                {formData.video_analysis_url.toLowerCase().match(/\.(webp|jpeg|jpg|gif|png)$/) ? (
                                    <img src={formData.video_analysis_url} className="w-full h-full object-contain" alt="Video Analysis / Screenshot" />
                                ) : (
                                    <video src={formData.video_analysis_url} className="w-full h-full object-cover" controls />
                                )}
                                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                                    {!readOnly && (
                                        <button
                                            onClick={() => {
                                                if (!confirm('¿Eliminar este archivo?')) return;
                                                setFormData((prev: any) => ({ ...prev, video_analysis_url: '' }));
                                            }}
                                            className="bg-red-500/80 hover:bg-red-600 text-white p-2 rounded-full backdrop-blur-sm transition-colors shadow-sm"
                                            title="Eliminar archivo"
                                        >
                                            <Trash2 className="w-5 h-5" />
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setModalContent({ 
                                            url: formData.video_analysis_url, 
                                            type: formData.video_analysis_url.toLowerCase().match(/\.(webp|jpeg|jpg|gif|png)$/) ? 'image' : 'video' 
                                        })}
                                        className="bg-black/50 hover:bg-black/70 text-white p-2 rounded-full backdrop-blur-sm"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"></path></svg>
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground/70">
                                {uploading ? (
                                    <span className="animate-pulse">{t('common.uploading' as any)}...</span>
                                ) : (
                                    <>
                                        <svg className="w-8 h-8 mb-2 opacity-30" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                                        <span className="text-xs text-center px-4">{t('injuries.detail.no_file' as any)}<br/>({t('injuries.detail.no_file_hint' as any, { defaultValue: 'Admite Video o Imagen' })})</span>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* DIAGNOSTIC TESTS CARD */}
                <div className="injury-card p-6 shadow-sm rounded-xl border border-border space-y-4">
                    <div className="flex justify-between items-center">
                        <h3 className="font-bold text-blue-900">{t('injuries.detail.diagnostic_tests' as any)}</h3>
                        <label className="w-8 h-8 rounded-full bg-blue-900 text-white flex items-center justify-center hover:bg-blue-800 transition-colors shadow-sm cursor-pointer" title="Nueva prueba">
                            <Plus className="w-5 h-5" />
                            <input type="file" accept="image/*,video/*" className="hidden" onChange={(e) => handleFileUpload(e, 'diagnostic')} disabled={uploading || readOnly} />
                        </label>
                    </div>

                    <div className="aspect-video bg-[#0f172a] rounded-lg relative overflow-hidden group">
                        {currentDiag ? (
                            <>
                                {currentDiag.type === 'video' ? (
                                    <video src={currentDiag.url} className="w-full h-full object-contain" controls />
                                ) : (
                                    <img src={currentDiag.url} alt="Diagnostic" className="w-full h-full object-contain" />
                                )}

                                {/* Controls Overlay */}
                                <div className="absolute inset-0 flex items-center justify-between p-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                    <button
                                        className="bg-black/50 hover:bg-black/70 text-white p-2 rounded-full pointer-events-auto"
                                        onClick={() => setDiagIndex(prev => Math.max(0, prev - 1))}
                                        disabled={diagIndex === 0}
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
                                    </button>

                                    <div className="absolute top-2 right-2 flex gap-2 pointer-events-auto">
                                        {!readOnly && (
                                            <button
                                                onClick={() => {
                                                    if (!confirm('¿Eliminar esta prueba diagnóstica?')) return;
                                                    setFormData((prev: any) => ({
                                                        ...prev,
                                                        diagnostic_files: prev.diagnostic_files.filter((_: any, idx: number) => idx !== diagIndex)
                                                    }));
                                                    setDiagIndex(prev => Math.max(0, prev - 1));
                                                }}
                                                className="bg-red-500/80 hover:bg-red-600 text-white p-2 rounded-full backdrop-blur-sm transition-colors shadow-sm"
                                                title="Eliminar prueba diagnóstica"
                                            >
                                                <Trash2 className="w-5 h-5" />
                                            </button>
                                        )}
                                        <button
                                            onClick={() => setModalContent({ url: currentDiag.url, type: currentDiag.type })}
                                            className="bg-black/50 hover:bg-black/70 text-white p-2 rounded-full backdrop-blur-sm transition-colors shadow-sm"
                                            title="Ver en pantalla completa"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"></path></svg>
                                        </button>
                                    </div>

                                    <button
                                        className="bg-black/50 hover:bg-black/70 text-white p-2 rounded-full pointer-events-auto"
                                        onClick={() => setDiagIndex(prev => Math.min(formData.diagnostic_files.length - 1, prev + 1))}
                                        disabled={diagIndex === formData.diagnostic_files.length - 1}
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                                    </button>
                                </div>
                                {/* Footer Info */}
                                <div className="absolute bottom-0 w-full bg-black/60 p-2 text-white text-xs flex justify-between">
                                    <span>{currentDiag.name}</span>
                                    <span>{diagIndex + 1} / {formData.diagnostic_files.length}</span>
                                </div>
                            </>
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground/70">
                                {uploading ? (
                                    <span className="animate-pulse">{t('common.uploading' as any)}...</span>
                                ) : (
                                    <>
                                        <FileText className="w-8 h-8 mb-2 opacity-30" />
                                        <span className="text-xs">{t('injuries.detail.no_tests' as any)}</span>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* 5. LINKED SESSIONS & TREATMENTS TABS */}
            <div className="injury-card p-8 shadow-sm rounded-xl border border-border">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex p-1 bg-muted rounded-xl border border-border">
                        <button
                            onClick={() => setSessionTab('treatments')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${sessionTab === 'treatments' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                        >
                            <Stethoscope className="w-3.5 h-3.5" />
                            {t('injuries.detail.treatments' as any)} ({treatments.length})
                        </button>
                        <button
                            onClick={() => setSessionTab('readaptation')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${sessionTab === 'readaptation' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                        >
                            <Dumbbell className="w-3.5 h-3.5" />
                            {t('injuries.detail.readaptation' as any)} ({sessions.length})
                        </button>
                    </div>
                    <Link
                        href={`/sessions/new?player_id=${injury.player_id}&injury_id=${injury.id}&type=${sessionTab === 'treatments' ? 'treatment' : 'readaptation'}`}
                        className="flex items-center gap-2 bg-primary hover:bg-primary text-white px-6 py-2.5 rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-sm"
                    >
                        <Plus className="w-5 h-5" />
                        {t('common.add' as any)} {sessionTab === 'treatments' ? t('injuries.detail.add_treatment' as any) : t('injuries.detail.add_session' as any)}
                    </Link>
                </div>

                <div className="overflow-x-auto">
                    {sessionTab === 'treatments' ? (
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-gray-100">
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">{t('injuries.date' as any)}</th>
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.technique_zone' as any)}</th>
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.notes' as any)}</th>
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.staff' as any)}</th>
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider text-right">{t('injuries.detail.action' as any)}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {treatments.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="py-10 text-center text-muted-foreground italic">{t('injuries.detail.no_treatments_msg' as any)}</td>
                                    </tr>
                                ) : (
                                    treatments.map((item) => (
                                        <tr key={item.id} className="group hover:bg-muted/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-blue-900 whitespace-nowrap">
                                                {getFormattedDate(item.treatment_date, { day: '2-digit', month: 'short' })}
                                            </td>
                                            <td className="py-4 px-4">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-foreground">{item.technique}</span>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] text-primary font-bold uppercase">{item.body_zone}</span>
                                                        {(() => {
                                                            const p = getPhaseForDate(item.treatment_date);
                                                            return (
                                                                <span className="text-[10px] font-bold uppercase" style={{ color: p.color }}>
                                                                    • {p.name}
                                                                </span>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-4 px-4 text-muted-foreground/70 max-w-md truncate" title={item.notes}>
                                                {item.notes || '-'}
                                            </td>
                                            <td className="py-4 px-4 text-muted-foreground text-xs font-semibold">
                                                {item.staff ? `${item.staff.first_name || ''} ${item.staff.last_name || ''}`.trim() : t('common.unknown' as any)}
                                            </td>
                                            <td className="py-4 px-4 text-right">
                                                <button
                                                    onClick={() => {
                                                        setEditingTreatment(item)
                                                        setIsTreatmentModalOpen(true)
                                                    }}
                                                    className="text-primary font-bold text-xs hover:underline flex items-center justify-end gap-1 ml-auto"
                                                >
                                                    {t('common.edit' as any)} <Edit2 className="w-3 h-3" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-gray-100">
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">{t('injuries.detail.session_number' as any)}</th>
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.date_phase' as any)}</th>
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.objective' as any)}</th>
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.responsible' as any)}</th>
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{t('injuries.detail.load' as any)}</th>
                                    <th className="py-3 px-4 text-[10px] uppercase font-bold text-muted-foreground tracking-wider text-right">{t('injuries.detail.action' as any)}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {sessions.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center text-muted-foreground italic">{t('injuries.detail.no_sessions_msg' as any)}</td>
                                    </tr>
                                ) : (
                                    sessions.map((s) => (
                                        <tr key={s.id} className="group hover:bg-muted/50 transition-colors">
                                            <td className="py-4 px-4 font-black text-blue-900 text-lg">
                                                #{s.session_number || '-'}
                                            </td>
                                            <td className="py-4 px-4">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-foreground">{getFormattedDate(s.session_date)}</span>
                                                    {(() => {
                                                        const p = getPhaseForDate(s.session_date);
                                                        return (
                                                            <span className="text-[10px] font-bold uppercase" style={{ color: p.color }}>
                                                                {p.name}
                                                            </span>
                                                        );
                                                    })()}
                                                </div>
                                            </td>
                                            <td className="py-4 px-4 text-foreground font-medium">
                                                {s.objective || t('common.no_objective' as any)}
                                            </td>
                                            <td className="py-4 px-4 text-muted-foreground text-xs font-semibold">
                                                {s.staff ? `${s.staff.first_name || ''} ${s.staff.last_name || ''}`.trim() : 'Desconocido'}
                                            </td>
                                            <td className="py-4 px-4">
                                                <div className="flex items-center gap-2">
                                                    <span className={`font-black px-2 py-1 rounded text-[10px] ${s.rpe >= 7 ? 'bg-red-50 text-red-700' : s.rpe >= 4 ? 'bg-yellow-50 text-yellow-700' : 'bg-green-50 text-green-700'}`}>
                                                        RPE: {s.rpe || 0}
                                                    </span>
                                                    <span className="bg-primary/5 text-primary font-bold px-2 py-1 rounded text-[10px]">
                                                        {s.duration_minutes}m
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="py-4 px-4 text-right">
                                                <Link href={`/sessions/${s.id}`} className="text-primary font-bold text-xs hover:underline flex items-center justify-end gap-1">
                                                    {t('injuries.detail.view' as any)} <ArrowRight className="w-3 h-3" strokeWidth={3} />
                                                </Link>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Floating Action Buttons */}
            <div className="fixed bottom-6 right-6 flex gap-4 z-50">
                <button
                    onClick={() => setShowReport(true)}
                    className="h-14 px-6 rounded-2xl bg-white text-slate-900 border-2 border-slate-200 shadow-xl flex items-center justify-center gap-2 hover:bg-slate-50 transition-all font-bold"
                >
                    <Printer className="w-6 h-6 text-primary" />
                    {t('injuries.detail.generate_report' as any)}
                </button>
                <PermissionGate resource="injuries" action="delete">
                    <button onClick={handleDelete} className="w-14 h-14 rounded-2xl bg-white text-destructive shadow-xl border-2 border-slate-200 flex items-center justify-center hover:bg-destructive/5 hover:scale-105 transition-all" title={t('common.delete' as any)}><Trash2 className="w-5 h-5" /></button>
                </PermissionGate>
                <PermissionGate resource="injuries" action="update">
                    <button onClick={handleSave} disabled={loading} className="h-14 px-8 rounded-2xl bg-primary text-white shadow-xl shadow-blue-900/40 flex items-center justify-center gap-2 hover:bg-primary hover:scale-105 transition-all font-black text-lg">
                        <Save className="w-6 h-6" />
                        {loading ? t('common.saving' as any) : t('injuries.detail.save_changes' as any)}
                    </button>
                </PermissionGate>
            </div>

            {/* Injury Report Modal */}
            {showReport && (
                <InjuryReport
                    injury={injury}
                    treatments={treatments}
                    sessions={sessions}
                    externalLoad={externalLoad}
                    assessments={assessments}
                    dailyRecovery={dailyRecovery}
                    onClose={() => setShowReport(false)}
                />
            )}

            {/* Treatment Edit Modal */}
            {isTreatmentModalOpen && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsTreatmentModalOpen(false)}>
                    <div className="bg-card text-card-foreground border border-border rounded-[2.5rem] shadow-2xl w-full max-w-2xl flex flex-col relative overflow-hidden max-h-[90vh]" onClick={e => e.stopPropagation()}>
                        <div className="p-8 bg-primary text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-5">
                                <div className="p-3 bg-white/20 backdrop-blur-xl rounded-[1.25rem]">
                                    <Activity className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-[0.25em] text-white/50 mb-1 italic">FISIOTERAPIA</p>
                                    <h2 className="text-xl font-black tracking-tight uppercase tracking-widest">{t('treatments.form.title_edit' as any)}</h2>
                                </div>
                            </div>
                            <button onClick={() => setIsTreatmentModalOpen(false)} className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-2xl transition-all">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-8 overflow-y-auto flex-1 custom-scrollbar">
                            <TreatmentForm
                                activeInjuries={[injury]}
                                staffList={staffList}
                                onSuccess={() => {
                                    setIsTreatmentModalOpen(false)
                                    router.refresh()
                                }}
                                initialData={editingTreatment}
                                readOnly={readOnly}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
