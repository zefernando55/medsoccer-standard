'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Activity, Target, Zap, TrendingUp, Heart, Scale, Calendar, User, Shield, Info, Calculator, Save, X, ArrowLeft, ChevronRight, Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'

interface NewAssessmentClientProps {
    players: any[]
}

const COLOR_CLASSES: Record<string, string> = {
    blue: 'border-blue-200 dark:border-blue-800 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 text-blue-900 dark:text-blue-100',
    purple: 'border-purple-200 dark:border-purple-800 bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950 dark:to-purple-900 text-purple-900 dark:text-purple-100',
    orange: 'border-orange-200 dark:border-orange-800 bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950 dark:to-orange-900 text-orange-900 dark:text-orange-100',
    emerald: 'border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950 dark:to-emerald-900 text-emerald-900 dark:text-emerald-100',
    pink: 'border-pink-200 dark:border-pink-800 bg-gradient-to-br from-pink-50 to-pink-100 dark:from-pink-950 dark:to-pink-900 text-pink-900 dark:text-pink-100',
    cyan: 'border-cyan-200 dark:border-cyan-800 bg-gradient-to-br from-cyan-50 to-cyan-100 dark:from-cyan-950 dark:to-cyan-900 text-cyan-900 dark:text-cyan-100',
    indigo: 'border-indigo-200 dark:border-indigo-800 bg-gradient-to-br from-indigo-50 to-indigo-100 dark:from-indigo-950 dark:to-indigo-900 text-indigo-900 dark:text-indigo-100',
}

export default function NewAssessmentClient({ players }: NewAssessmentClientProps) {
    const router = useRouter()
    const supabase = createClient()
    const { t } = useI18n()

    const ASSESSMENT_TYPES = [
        { id: 'field', name: t('assessments.test_types.field'), icon: Activity, color: 'blue', description: t('assessments.test_types.field_desc') },
        { id: 'strength', name: t('assessments.test_types.strength'), icon: Target, color: 'purple', description: t('assessments.test_types.strength_desc') },
        { id: 'sprint', name: t('assessments.test_types.sprint'), icon: Zap, color: 'orange', description: t('assessments.test_types.sprint_desc') },
        { id: 'jump', name: t('assessments.test_types.jump'), icon: TrendingUp, color: 'emerald', description: t('assessments.test_types.jump_desc') },
        { id: 'mobility', name: t('assessments.test_types.mobility'), icon: Heart, color: 'pink', description: t('assessments.test_types.mobility_desc') },
        { id: 'body', name: t('assessments.test_types.body'), icon: Scale, color: 'cyan', description: t('assessments.test_types.body_desc') },
        { id: 'vald', name: t('assessments.test_types.vald'), icon: Shield, color: 'indigo', description: t('assessments.test_types.vald_desc') },
    ]

    const [step, setStep] = useState(1) // 1: Selección, 2: Formulario
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
    const [selectedPlayer, setSelectedPlayer] = useState('')
    const [selectedType, setSelectedType] = useState('')
    const [loading, setLoading] = useState(false)

    // Form data states
    const [fieldData, setFieldData] = useState({ sprint_10m: '', sprint_20m: '', sprint_30m: '', yo_yo_ir1_distance: '', yo_yo_ir2_distance: '', ift_30_15_speed: '', ift_30_15_vo2max: '', rsa_best_time: '', rsa_worst_time: '', rsa_mean_time: '', rsa_fatigue_index: '', cod_505_left: '', cod_505_right: '', cod_illinois: '', notes: '' })
    const [strengthData, setStrengthData] = useState({ squat_1rm: '', bench_press_1rm: '', deadlift_1rm: '', hip_ext_left: '', hip_ext_right: '', knee_ext_left: '', knee_ext_right: '', ankle_ext_left: '', ankle_ext_right: '', bilateral_asymmetry: '', notes: '' })
    const [sprintData, setSprintData] = useState({ butt_kicking_left: '', butt_kicking_right: '', hip_recovery_left: '', hip_recovery_right: '', trunk_inclination_left: '', trunk_inclination_right: '', alpha_tandem_left: '', alpha_tandem_right: '', foot_distance_left: '', foot_distance_right: '', alpha_knee_support_left: '', alpha_knee_support_right: '', alpha_ankle_support_left: '', alpha_ankle_support_right: '', heel_strike_left: 'NO', heel_strike_right: 'NO', notes: '' })
    const [jumpData, setJumpData] = useState({ cmj_height: '', cmj_peak_power: '', cmj_peak_power_kg: '', cmj_rsi_mod: '', cmj_contraction_time: '', cmj_ft_ct_ratio: '', sj_height: '', sj_peak_power: '', sj_peak_power_kg: '', dj_height: '', dj_contact_time: '', dj_rsi: '', notes: '' })
    const [mobilityData, setMobilityData] = useState({
        aspecto_postural_anterior_glide: 'NO', aspecto_postural_anteversion_pelvica: 'NO', aspecto_postural_retroversion_pelvica: 'NO', aspecto_postural_hiperextension_rodillas: 'NO', aspecto_postural_hipercifosis_toracica: 'NO', aspecto_postural_alteracion_frontal: 'NO',
        hip_flexion_left: '', hip_flexion_right: '',
        hip_ri_90_left: '', hip_ri_90_right: '',
        hip_re_90_left: '', hip_re_90_right: '',
        hip_ri_prono_left: '', hip_ri_prono_right: '',
        hip_re_prono_left: '', hip_re_prono_right: '',
        hip_total_90_left: '', hip_total_90_right: '',
        hip_total_prono_left: '', hip_total_prono_right: '',
        hip_kfot_left: '', hip_kfot_right: '',
        hip_adduction_left: '', hip_adduction_right: '',
        ake_test_left: '', ake_test_right: '',
        hip_jurdan_left: '', hip_jurdan_right: '',
        knee_jurdan_left: '', knee_jurdan_right: '',
        angle_jurdan_left: '', angle_jurdan_right: '',
        lunge_test_left: '', lunge_test_right: '',
        ankle_sdt_left: '', ankle_sdt_right: '',
        cinematic_lateral_swift_sdt_left: 'NO', cinematic_lateral_swift_sdt_right: 'NO',
        cinematic_drop_pelvico_sdt_left: 'NO', cinematic_drop_pelvico_sdt_right: 'NO',
        cinematic_valgo_rodilla_sdt_left: 'NO', cinematic_valgo_rodilla_sdt_right: 'NO',
        cinematic_knee_flexion_sdt_left: '', cinematic_knee_flexion_sdt_right: '',
        cinematic_knee_flexion_sq_left: '', cinematic_knee_flexion_sq_right: '',
        cinematic_trunk_inclination_sq: '',
        toe_touch: 'OK',
        global_extension: 'OK',
        side_bend_left: 'NO', side_bend_right: 'NO',
        cinematic_asimetria_side_bend: 'NO',
        cinematic_single_leg_stand_left: 'OK', cinematic_single_leg_stand_right: 'OK',
        notes: ''
    })
    const [valdData, setValdData] = useState({ device: 'ForceFrame', test_type: 'Strength', movement: 'Hip Adduction', direction: 'Squeeze', position: 'Hip AD/AB - 45', left_value: '', right_value: '', neutral_value: '', imbalance_pct: '', left_rfd: '', right_rfd: '', notes: '' })

    const [testTypes, setTestTypes] = useState<any[]>([])
    const [maxStrengthTests, setMaxStrengthTests] = useState<any[]>([{ name: 'Sentadilla (Squat)', value_bilateral: '', is_unilateral: false }])
    const [isometricTests, setIsometricTests] = useState<any[]>([{ name: 'Extensión de Rodilla', value_left: '', value_right: '', is_unilateral: true }])
    const [showNewTypeInput, setShowNewTypeInput] = useState<{ category: string, index: number } | null>(null)
    const [newTypeName, setNewTypeName] = useState('')

    useEffect(() => {
        const fetchTypes = async () => {
            const { data, error } = await supabase.from('performance_test_types').select('*').order('name')
            if (data) setTestTypes(data)
        }
        fetchTypes()
    }, [])

    const handleAddTestRow = (category: 'max_strength' | 'isometric') => {
        const defaultType = testTypes.find(t => t.category === category)
        const newRow = {
            name: defaultType?.name || (category === 'max_strength' ? 'Nueva Prueba' : 'Nueva Prueba'),
            value_bilateral: '',
            value_left: '',
            value_right: '',
            is_unilateral: category === 'isometric'
        }
        if (category === 'max_strength') setMaxStrengthTests([...maxStrengthTests, newRow])
        else setIsometricTests([...isometricTests, newRow])
    }

    const handleRemoveTestRow = (category: 'max_strength' | 'isometric', index: number) => {
        if (category === 'max_strength') setMaxStrengthTests(maxStrengthTests.filter((_, i) => i !== index))
        else setIsometricTests(isometricTests.filter((_, i) => i !== index))
    }

    const handleUpdateTestRow = (category: 'max_strength' | 'isometric', index: number, field: string, value: any) => {
        if (value === 'NEW') {
            setShowNewTypeInput({ category, index })
            return
        }

        const setter = category === 'max_strength' ? setMaxStrengthTests : setIsometricTests
        const currentList = category === 'max_strength' ? maxStrengthTests : isometricTests

        const newList = [...currentList]
        newList[index] = { ...newList[index], [field]: value }

        // Auto-configure mode if type changes
        if (field === 'name') {
            const typeInfo = testTypes.find(t => t.name === value)
            if (typeInfo) {
                newList[index].is_unilateral = typeInfo.preferred_mode === 'unilateral'
            }
        }

        setter(newList)
    }

    const handleCreateNewType = async () => {
        if (!newTypeName || !showNewTypeInput) return
        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('performance_test_types')
                .insert({
                    name: newTypeName,
                    category: showNewTypeInput.category,
                    preferred_mode: showNewTypeInput.category === 'isometric' ? 'unilateral' : 'bilateral'
                })
                .select()
                .single()

            if (error) throw error

            setTestTypes(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
            handleUpdateTestRow(showNewTypeInput.category as any, showNewTypeInput.index, 'name', data.name)
            setNewTypeName('')
            setShowNewTypeInput(null)
        } catch (error: any) {
            alert(t('assessments.messages.error_creating_test') + error.message)
        } finally {
            setLoading(false)
        }
    }

    const [bodyData, setBodyData] = useState({
        weight: '', height: '', race: t('assessments.races.caucasian'), bmi: '', ponderal_index: '', kg_to_lose: '0', mm_to_lose: '0',
        tri_1: '', tri_2: '', tri_3: '', tri_mean: '',
        sub_1: '', sub_2: '', sub_3: '', sub_mean: '',
        sup_1: '', sup_2: '', sup_3: '', sup_mean: '',
        abd_1: '', abd_2: '', abd_3: '', abd_mean: '',
        thi_1: '', thi_2: '', thi_3: '', thi_mean: '',
        calf_1: '', calf_2: '', calf_3: '', calf_mean: '',
        iliac_1: '', iliac_2: '', iliac_3: '', iliac_mean: '',
        sum_6_folds: '0.00',
        diam_humerus: '', diam_wrist: '', diam_femur: '',
        perim_arm_relaxed: '', perim_arm_flexed: '', perim_calf: '', perim_thigh: '',
        carter_fat_kg: '0.00', carter_fat_percent: '0.00',
        carter_muscle_kg: '0.00', carter_muscle_percent: '0.00',
        carter_bone_kg: '0.00', carter_bone_percent: '0.00',
        carter_residual_kg: '0.00', carter_residual_percent: '0.00',
        faulkner_fat_kg: '0.00', faulkner_fat_percent: '0.00',
        faulkner_muscle_kg: '0.00', faulkner_muscle_percent: '0.00',
        faulkner_bone_kg: '0.00', faulkner_bone_percent: '0.00',
        faulkner_residual_kg: '0.00', faulkner_residual_percent: '0.00',
        lee_muscle_kg: '0.00', notes: ''
    })

    const calculateBodyStats = () => {
        const w = parseFloat(bodyData.weight)
        const h = parseFloat(bodyData.height)
        if (!w || !h) return

        const hM = h / 100
        const bmiValue = (w / (hM * hM)).toFixed(2)
        const piValue = (w / (hM ** 3)).toFixed(2)

        const getMean = (a: string, b: string, c: string) => {
            const vals = [parseFloat(a), parseFloat(b), parseFloat(c)].filter(v => !isNaN(v))
            return vals.length > 0 ? (vals.reduce((s, v) => s + v, 0) / vals.length) : 0
        }

        const triM = getMean(bodyData.tri_1, bodyData.tri_2, bodyData.tri_3)
        const subM = getMean(bodyData.sub_1, bodyData.sub_2, bodyData.sub_3)
        const supM = getMean(bodyData.sup_1, bodyData.sup_2, bodyData.sup_3)
        const abdM = getMean(bodyData.abd_1, bodyData.abd_2, bodyData.abd_3)
        const thiM = getMean(bodyData.thi_1, bodyData.thi_2, bodyData.thi_3)
        const calfM = getMean(bodyData.calf_1, bodyData.calf_2, bodyData.calf_3)
        const iliacM = getMean(bodyData.iliac_1, bodyData.iliac_2, bodyData.iliac_3)

        const sum6Val = triM + subM + supM + abdM + thiM + calfM

        const fatPctCY = (sum6Val * 0.1051) + 2.585
        const fatKgCY = w * (fatPctCY / 100)

        // Target calculations (e.g., target 10% fat)
        const targetPct = 10
        const targetWeight = (w - fatKgCY) / (1 - (targetPct / 100))
        const kgToLose = Math.max(0, w - targetWeight)
        const mmToLose = Math.max(0, sum6Val - 40) // Target 40mm for sum of 6

        const sum4 = triM + subM + supM + abdM
        const fatPctF = (sum4 * 0.153) + 5.783
        const fatKgF = w * (fatPctF / 100)

        const dHum = parseFloat(bodyData.diam_humerus) / 100
        const dFem = parseFloat(bodyData.diam_femur) / 100
        let boneKgValue = 0
        if (dHum && dFem) boneKgValue = 3.02 * Math.pow((hM * hM * dHum * dFem * 400), 0.712)
        const bonePctValue = (boneKgValue / w) * 100

        const resPctVal = 24.1
        const resKgVal = w * (resPctVal / 100)
        const musKgCYVal = w - fatKgCY - boneKgValue - resKgVal
        const musPctCYVal = (musKgCYVal / w) * 100

        setBodyData(prev => ({
            ...prev, bmi: bmiValue, ponderal_index: piValue,
            tri_mean: triM.toFixed(2), sub_mean: subM.toFixed(2), sup_mean: supM.toFixed(2),
            abd_mean: abdM.toFixed(2), thi_mean: thiM.toFixed(2), calf_mean: calfM.toFixed(2),
            iliac_mean: iliacM.toFixed(2), sum_6_folds: sum6Val.toFixed(2),
            kg_to_lose: kgToLose.toFixed(2), mm_to_lose: mmToLose.toFixed(2),
            carter_fat_percent: fatPctCY.toFixed(2), carter_fat_kg: fatKgCY.toFixed(2),
            carter_bone_kg: boneKgValue.toFixed(2), carter_bone_percent: bonePctValue.toFixed(2),
            carter_residual_kg: resKgVal.toFixed(2), carter_residual_percent: resPctVal.toFixed(2),
            carter_muscle_kg: musKgCYVal.toFixed(2), carter_muscle_percent: musPctCYVal.toFixed(2),
            faulkner_fat_percent: fatPctF.toFixed(2), faulkner_fat_kg: fatKgF.toFixed(2),
            faulkner_bone_kg: boneKgValue.toFixed(2), faulkner_bone_percent: bonePctValue.toFixed(2),
            faulkner_residual_kg: resKgVal.toFixed(2), faulkner_residual_percent: resPctVal.toFixed(2),
            faulkner_muscle_kg: (w - fatKgF - boneKgValue - resKgVal).toFixed(2),
            faulkner_muscle_percent: ((w - fatKgF - boneKgValue - resKgVal) / w * 100).toFixed(2),
            lee_muscle_kg: (triM + subM + thiM).toFixed(2)
        }))
    }

    const handleSaveStrength = async () => {
        setLoading(true)
        try {
            const results = [
                ...maxStrengthTests.map(t => ({
                    player_id: selectedPlayer,
                    assessment_date: selectedDate,
                    test_type_name: t.name,
                    category: 'max_strength',
                    is_unilateral: t.is_unilateral,
                    value_left: t.is_unilateral ? parseFloat(t.value_left) || null : null,
                    value_right: t.is_unilateral ? parseFloat(t.value_right) || null : null,
                    value_bilateral: !t.is_unilateral ? parseFloat(t.value_bilateral) || null : null,
                })),
                ...isometricTests.map(t => ({
                    player_id: selectedPlayer,
                    assessment_date: selectedDate,
                    test_type_name: t.name,
                    category: 'isometric',
                    is_unilateral: t.is_unilateral,
                    value_left: t.is_unilateral ? parseFloat(t.value_left) || null : null,
                    value_right: t.is_unilateral ? parseFloat(t.value_right) || null : null,
                    value_bilateral: !t.is_unilateral ? parseFloat(t.value_bilateral) || null : null,
                }))
            ].filter(r => r.value_left !== null || r.value_right !== null || r.value_bilateral !== null)

            if (results.length > 0) {
                const { error } = await supabase.from('performance_test_results').insert(results)
                if (error) throw error
            }

            alert(t('assessments.messages.strength_saved'))
            router.push(`/assessments/player/${selectedPlayer}`)
        } catch (error: any) {
            alert(t('assessments.messages.error_saving') + error.message)
        } finally {
            setLoading(false)
        }
    }
    const saveGeneric = async (table: string, data: any) => {
        setLoading(true)
        try {
            const stringFields = [
                'notes', 'heel_strike_left', 'heel_strike_right', 'toe_touch', 'global_extension', 'device', 'test_type', 'movement', 'direction', 'position',
                'aspecto_postural_anterior_glide', 'aspecto_postural_anteversion_pelvica', 'aspecto_postural_retroversion_pelvica', 'aspecto_postural_hiperextension_rodillas', 'aspecto_postural_hipercifosis_toracica', 'aspecto_postural_alteracion_frontal',
                'cinematic_lateral_swift_sdt_left', 'cinematic_lateral_swift_sdt_right', 'cinematic_drop_pelvico_sdt_left', 'cinematic_drop_pelvico_sdt_right', 'cinematic_valgo_rodilla_sdt_left', 'cinematic_valgo_rodilla_sdt_right',
                'cinematic_asimetria_side_bend', 'side_bend_left', 'side_bend_right', 'cinematic_single_leg_stand_left', 'cinematic_single_leg_stand_right'
            ]
            const payload = {
                player_id: selectedPlayer,
                assessment_date: selectedDate,
                test_date: selectedDate, // For vald_tests which uses test_date
                ...Object.fromEntries(Object.entries(data).map(([k, v]) => [
                    k, v === '' ? null : (stringFields.includes(k) ? v : parseFloat(v as string))
                ]))
            }

            // Remove assessment_date if it's vald_tests as it uses test_date
            if (table === 'vald_tests') {
                delete (payload as any).assessment_date
            }

            const { error } = await supabase.from(table).insert(payload)
            if (error) throw error
            alert('Valoración guardada correctamente')
            router.push(`/assessments/player/${selectedPlayer}`)
        } catch (error: any) {
            alert('Error: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    const handleSaveBody = async () => {
        setLoading(true)
        try {
            const payload = {
                player_id: selectedPlayer,
                assessment_date: selectedDate,
                weight: parseFloat(bodyData.weight) || null,
                height: parseFloat(bodyData.height) || null,
                race: bodyData.race,
                bmi: parseFloat(bodyData.bmi) || null,
                ponderal_index: parseFloat(bodyData.ponderal_index) || null,
                kg_to_lose: parseFloat(bodyData.kg_to_lose) || 0,
                mm_to_lose: parseFloat(bodyData.mm_to_lose) || 0,
                skinfold_triceps_1: parseFloat(bodyData.tri_1) || null,
                skinfold_triceps_2: parseFloat(bodyData.tri_2) || null,
                skinfold_triceps_3: parseFloat(bodyData.tri_3) || null,
                skinfold_triceps_mean: parseFloat(bodyData.tri_mean) || null,
                skinfold_subscapular_1: parseFloat(bodyData.sub_1) || null,
                skinfold_subscapular_2: parseFloat(bodyData.sub_2) || null,
                skinfold_subscapular_3: parseFloat(bodyData.sub_3) || null,
                skinfold_subscapular_mean: parseFloat(bodyData.sub_mean) || null,
                skinfold_suprailiac_1: parseFloat(bodyData.sup_1) || null,
                skinfold_suprailiac_2: parseFloat(bodyData.sup_2) || null,
                skinfold_suprailiac_3: parseFloat(bodyData.sup_3) || null,
                skinfold_suprailiac_mean: parseFloat(bodyData.sup_mean) || null,
                skinfold_abdominal_1: parseFloat(bodyData.abd_1) || null,
                skinfold_abdominal_2: parseFloat(bodyData.abd_2) || null,
                skinfold_abdominal_3: parseFloat(bodyData.abd_3) || null,
                skinfold_abdominal_mean: parseFloat(bodyData.abd_mean) || null,
                skinfold_thigh_anterior_1: parseFloat(bodyData.thi_1) || null,
                skinfold_thigh_anterior_2: parseFloat(bodyData.thi_2) || null,
                skinfold_thigh_anterior_3: parseFloat(bodyData.thi_3) || null,
                skinfold_thigh_anterior_mean: parseFloat(bodyData.thi_mean) || null,
                skinfold_medial_calf_1: parseFloat(bodyData.calf_1) || null,
                skinfold_medial_calf_2: parseFloat(bodyData.calf_2) || null,
                skinfold_medial_calf_3: parseFloat(bodyData.calf_3) || null,
                skinfold_medial_calf_mean: parseFloat(bodyData.calf_mean) || null,
                skinfold_iliac_crest_1: parseFloat(bodyData.iliac_1) || null,
                skinfold_iliac_crest_2: parseFloat(bodyData.iliac_2) || null,
                skinfold_iliac_crest_3: parseFloat(bodyData.iliac_3) || null,
                skinfold_iliac_crest_mean: parseFloat(bodyData.iliac_mean) || null,
                skinfold_sum: parseFloat(bodyData.sum_6_folds) || null,
                diam_humerus: parseFloat(bodyData.diam_humerus) || null,
                diam_wrist: parseFloat(bodyData.diam_wrist) || null,
                diam_femur: parseFloat(bodyData.diam_femur) || null,
                perim_arm_relaxed: parseFloat(bodyData.perim_arm_relaxed) || null,
                perim_arm_flexed: parseFloat(bodyData.perim_arm_flexed) || null,
                perim_calf: parseFloat(bodyData.perim_calf) || null,
                perim_thigh_right: parseFloat(bodyData.perim_thigh) || null,
                carter_fat_kg: parseFloat(bodyData.carter_fat_kg) || null,
                carter_fat_percent: parseFloat(bodyData.carter_fat_percent) || null,
                carter_muscle_kg: parseFloat(bodyData.carter_muscle_kg) || null,
                carter_muscle_percent: parseFloat(bodyData.carter_muscle_percent) || null,
                carter_bone_kg: parseFloat(bodyData.carter_bone_kg) || null,
                carter_bone_percent: parseFloat(bodyData.carter_bone_percent) || null,
                carter_residual_kg: parseFloat(bodyData.carter_residual_kg) || null,
                carter_residual_percent: parseFloat(bodyData.carter_residual_percent) || null,
                faulkner_fat_kg: parseFloat(bodyData.faulkner_fat_kg) || null,
                faulkner_fat_percent: parseFloat(bodyData.faulkner_fat_percent) || null,
                faulkner_muscle_kg: parseFloat(bodyData.faulkner_muscle_kg) || null,
                faulkner_muscle_percent: parseFloat(bodyData.faulkner_muscle_percent) || null,
                faulkner_bone_kg: parseFloat(bodyData.faulkner_bone_kg) || null,
                faulkner_bone_percent: parseFloat(bodyData.faulkner_bone_percent) || null,
                faulkner_residual_kg: parseFloat(bodyData.faulkner_residual_kg) || null,
                faulkner_residual_percent: parseFloat(bodyData.faulkner_residual_percent) || null,
                lee_muscle_kg: parseFloat(bodyData.lee_muscle_kg) || null,
                notes: bodyData.notes
            }
            const { error } = await supabase.from('body_composition').insert(payload)
            if (error) throw error
            alert('Valoración guardada correctamente')
            router.push(`/assessments/player/${selectedPlayer}`)
        } catch (error: any) {
            alert('Error: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    if (step === 1) {
        return (
            <div className="space-y-6 pb-12 animate-fade-in">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-black text-foreground">Nueva Valoración</h1>
                        <p className="text-muted-foreground">Selecciona detalles de la prueba</p>
                    </div>
                    <button
                        onClick={() => router.push('/assessments')}
                        className="px-4 py-2 rounded-xl bg-muted/50 hover:bg-muted font-bold transition-all flex items-center gap-2"
                    >
                        <ArrowLeft size={16} />
                        Volver
                    </button>
                </div>
                <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div><label className="text-sm font-bold flex items-center gap-2 mb-2"><Calendar size={16} />Fecha</label><input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="w-full bg-background border border-border rounded-xl p-3 focus:ring-2 focus:ring-primary outline-none" /></div>
                        <div><label className="text-sm font-bold flex items-center gap-2 mb-2"><User size={16} />Jugador</label><select value={selectedPlayer} onChange={e => setSelectedPlayer(e.target.value)} className="w-full bg-background border border-border rounded-xl p-3 focus:ring-2 focus:ring-primary outline-none"><option value="">Seleccionar...</option>{players.map(p => <option key={p.id} value={p.id}>#{p.number} - {p.name}</option>)}</select></div>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {ASSESSMENT_TYPES.map(t => (
                        <button key={t.id} onClick={() => { setSelectedType(t.id); setStep(2) }} disabled={!selectedPlayer || !selectedDate} className={`p-6 rounded-2xl border-2 transition-all text-left ${!selectedPlayer || !selectedDate ? 'opacity-30 grayscale cursor-not-allowed' : `${COLOR_CLASSES[t.color]}`}`}>
                            <t.icon className="w-8 h-8 mb-3 opacity-80" /><h3 className="text-lg font-black mb-1">{t.name}</h3><p className="text-sm opacity-70">{t.description}</p>
                        </button>
                    ))}
                </div>
            </div>
        )
    }

    const currentPlayerName = players.find(p => p.id === selectedPlayer)?.name || 'Jugador'
    const formattedDateString = new Date(selectedDate).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })

    // Common Header for Step 2
    const FormHeader = ({ title, color }: { title: string, color: string }) => (
        <div className="flex items-center justify-between mb-8">
            <div><h1 className="text-3xl font-black">{title}</h1><p className="text-muted-foreground font-bold">{currentPlayerName} • {formattedDateString}</p></div>
            <button onClick={() => setStep(1)} className="px-4 py-2 rounded-xl bg-muted/50 hover:bg-muted font-bold transition-all flex items-center gap-2"><ArrowLeft size={16} />Volver</button>
        </div>
    )

    if (selectedType === 'body') {
        return (
            <div className="space-y-6 pb-20 animate-fade-in max-w-6xl mx-auto">
                <div className="flex items-center justify-between sticky top-0 bg-background/80 backdrop-blur-md z-20 py-4 border-b border-border/50">
                    <div><h1 className="text-3xl font-black">Composición Corporal</h1><p className="text-primary font-bold text-xs uppercase tracking-widest">{currentPlayerName}</p></div>
                    <div className="flex gap-4">
                        <button onClick={() => setStep(1)} className="px-5 py-2.5 rounded-xl border border-border hover:bg-muted font-bold">Cancelar</button>
                        <button onClick={calculateBodyStats} className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold flex items-center gap-2"><Calculator size={18} />Calcular</button>
                        <button onClick={handleSaveBody} disabled={loading} className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-primary-foreground font-black shadow-lg flex items-center gap-2"><Save size={18} />Guardar</button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-8 space-y-6">
                        <div className="bg-card rounded-[2rem] border border-border p-8 shadow-xl">
                            <h2 className="text-xl font-black mb-6 flex items-center gap-2 text-primary tracking-tight">Datos Antropométricos</h2>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                <div><label className="text-[10px] uppercase font-black text-muted-foreground block mb-2">Peso (kg)</label><input type="number" step="0.1" value={bodyData.weight} onChange={e => setBodyData({ ...bodyData, weight: e.target.value })} className="w-full bg-muted border-none rounded-xl p-3 font-black text-xl" /></div>
                                <div><label className="text-[10px] uppercase font-black text-muted-foreground block mb-2">Talla (cm)</label><input type="number" value={bodyData.height} onChange={e => setBodyData({ ...bodyData, height: e.target.value })} className="w-full bg-muted border-none rounded-xl p-3 font-black text-xl" /></div>
                                <div><label className="text-[10px] uppercase font-black text-muted-foreground block mb-2">Raza</label><input type="text" value={bodyData.race} onChange={e => setBodyData({ ...bodyData, race: e.target.value })} className="w-full bg-muted border-none rounded-xl p-3 font-bold" /></div>
                                <div className="bg-primary/5 p-3 rounded-xl border border-primary/10">
                                    <p className="text-[10px] uppercase font-black text-primary/60">IMC</p>
                                    <p className="text-2xl font-black text-primary">{bodyData.bmi || '--'}</p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-card rounded-[2rem] border border-border overflow-hidden shadow-xl">
                            <div className="p-6 border-b border-border bg-muted/30 flex justify-between items-center">
                                <h2 className="text-xl font-black tracking-tight">Marcaje de Pliegues (mm)</h2>
                                <span className="bg-primary text-primary-foreground px-4 py-1.5 rounded-full text-sm font-black uppercase tracking-widest shadow-lg">Suma: {bodyData.sum_6_folds}</span>
                            </div>
                            <table className="w-full text-left">
                                <thead className="bg-muted/50 text-[10px] uppercase font-black text-muted-foreground border-b border-border">
                                    <tr><th className="p-4">Pliegue</th><th className="p-4 text-center">Toma 1</th><th className="p-4 text-center">Toma 2</th><th className="p-4 text-center">Toma 3</th><th className="p-4 bg-primary/5 text-primary text-center">Media</th></tr>
                                </thead>
                                <tbody className="divide-y divide-border/50">
                                    {[{ id: 'tri', name: 'Tricipital' }, { id: 'sub', name: 'Subescapular' }, { id: 'sup', name: 'Supraspinal' }, { id: 'abd', name: 'Abdominal' }, { id: 'thi', name: 'Muslo Anterior' }, { id: 'calf', name: 'Pierna Medial' }, { id: 'iliac', name: 'Cresta Iliaca' }].map(f => (
                                        <tr key={f.id} className="hover:bg-muted/20 transition-colors">
                                            <td className="p-4 font-bold text-sm text-foreground">{f.name}</td>
                                            <td className="p-2"><input type="number" step="0.1" value={(bodyData as any)[`${f.id}_1`]} onChange={e => setBodyData({ ...bodyData, [`${f.id}_1`]: e.target.value })} className="w-full bg-muted/50 border-none rounded-xl p-2.5 text-center font-bold" /></td>
                                            <td className="p-2"><input type="number" step="0.1" value={(bodyData as any)[`${f.id}_2`]} onChange={e => setBodyData({ ...bodyData, [`${f.id}_2`]: e.target.value })} className="w-full bg-muted/50 border-none rounded-xl p-2.5 text-center font-bold" /></td>
                                            <td className="p-2"><input type="number" step="0.1" value={(bodyData as any)[`${f.id}_3`]} onChange={e => setBodyData({ ...bodyData, [`${f.id}_3`]: e.target.value })} className="w-full bg-muted/50 border-none rounded-xl p-2.5 text-center font-bold" /></td>
                                            <td className="p-4 bg-primary/5 text-center font-black text-primary">{(bodyData as any)[`${f.id}_mean`]}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="lg:col-span-4 space-y-6">
                        <div className="bg-card rounded-[2rem] border border-border p-6 shadow-xl space-y-6">
                            <div>
                                <h3 className="text-[10px] font-black uppercase text-primary mb-4 tracking-widest">Diámetros (cm)</h3>
                                <div className="grid grid-cols-3 gap-3">
                                    <input placeholder="Húmero" type="number" step="0.01" value={bodyData.diam_humerus} onChange={e => setBodyData({ ...bodyData, diam_humerus: e.target.value })} className="bg-muted border-none rounded-xl p-3 text-xs font-bold" />
                                    <input placeholder="Muñeca" type="number" step="0.01" value={bodyData.diam_wrist} onChange={e => setBodyData({ ...bodyData, diam_wrist: e.target.value })} className="bg-muted border-none rounded-xl p-3 text-xs font-bold" />
                                    <input placeholder="Femur" type="number" step="0.01" value={bodyData.diam_femur} onChange={e => setBodyData({ ...bodyData, diam_femur: e.target.value })} className="bg-muted border-none rounded-xl p-3 text-xs font-bold" />
                                </div>
                            </div>
                            <div>
                                <h3 className="text-[10px] font-black uppercase text-primary mb-4 tracking-widest">Perímetros (cm)</h3>
                                <div className="grid grid-cols-2 gap-3">
                                    <input placeholder="Brazo Rel." type="number" value={bodyData.perim_arm_relaxed} onChange={e => setBodyData({ ...bodyData, perim_arm_relaxed: e.target.value })} className="bg-muted border-none rounded-xl p-3 text-sm font-bold" />
                                    <input placeholder="Brazo Con." type="number" value={bodyData.perim_arm_flexed} onChange={e => setBodyData({ ...bodyData, perim_arm_flexed: e.target.value })} className="bg-muted border-none rounded-xl p-3 text-sm font-bold" />
                                    <input placeholder="Pierna" type="number" value={bodyData.perim_calf} onChange={e => setBodyData({ ...bodyData, perim_calf: e.target.value })} className="bg-muted border-none rounded-xl p-3 text-sm font-bold" />
                                    <input placeholder="Muslo" type="number" value={bodyData.perim_thigh} onChange={e => setBodyData({ ...bodyData, perim_thigh: e.target.value })} className="bg-muted border-none rounded-xl p-3 text-sm font-bold" />
                                </div>
                            </div>
                        </div>

                        {/* Dual Results Panel */}
                        <div className="bg-slate-950 text-white rounded-[2rem] p-8 shadow-2xl border border-white/5">
                            <div className="grid grid-cols-2 gap-8">
                                {/* Carter Column */}
                                <div className="space-y-6">
                                    <div className="flex items-center gap-2 mb-4">
                                        <div className="w-1 h-3 bg-blue-500 rounded-full"></div>
                                        <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-400">Carter-Yuhasz</h3>
                                    </div>
                                    <div className="space-y-4">
                                        {[
                                            { label: 'Masa Grasa', pct: bodyData.carter_fat_percent, kg: bodyData.carter_fat_kg },
                                            { label: 'Masa Muscular', pct: bodyData.carter_muscle_percent, kg: bodyData.carter_muscle_kg },
                                            { label: 'Masa Ósea', pct: bodyData.carter_bone_percent, kg: bodyData.carter_bone_kg },
                                            { label: 'Residual', pct: bodyData.carter_residual_percent, kg: bodyData.carter_residual_kg }
                                        ].map((r, idx) => (
                                            <div key={idx} className="border-b border-white/5 pb-2">
                                                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter mb-1">{r.label}</p>
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-xl font-black">{r.pct}%</span>
                                                    <span className="text-[10px] text-slate-400 font-medium">{r.kg}kg</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Faulkner Column */}
                                <div className="space-y-6">
                                    <div className="flex items-center gap-2 mb-4">
                                        <div className="w-1 h-3 bg-emerald-500 rounded-full"></div>
                                        <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">Faulkner</h3>
                                    </div>
                                    <div className="space-y-4">
                                        {[
                                            { label: 'Masa Grasa', pct: bodyData.faulkner_fat_percent, kg: bodyData.faulkner_fat_kg },
                                            { label: 'Masa Muscular', pct: bodyData.faulkner_muscle_percent, kg: bodyData.faulkner_muscle_kg },
                                            { label: 'Masa Ósea', pct: bodyData.faulkner_bone_percent, kg: bodyData.faulkner_bone_kg },
                                            { label: 'Residual', pct: bodyData.faulkner_residual_percent, kg: bodyData.faulkner_residual_kg }
                                        ].map((r, idx) => (
                                            <div key={idx} className="border-b border-white/5 pb-2">
                                                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter mb-1">{r.label}</p>
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-xl font-black">{r.pct}%</span>
                                                    <span className="text-[10px] text-slate-400 font-medium">{r.kg}kg</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Health Alerts */}
                        <div className="space-y-3">
                            <div className="bg-primary/10 border border-primary/20 rounded-2xl p-5 flex justify-between items-center transition-all hover:bg-primary/15">
                                <div><p className="text-[10px] font-black uppercase tracking-widest text-primary opacity-60 mb-1">Objetivo: KG a Perder</p><p className="text-2xl font-black text-primary">{bodyData.kg_to_lose} kg</p></div>
                                <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center text-primary"><Target size={20} /></div>
                            </div>
                            <div className="bg-orange-500/10 border border-orange-500/20 rounded-2xl p-5 flex justify-between items-center transition-all hover:bg-orange-500/15">
                                <div><p className="text-[10px] font-black uppercase tracking-widest text-orange-600 opacity-60 mb-1">Objetivo: MM a Perder</p><p className="text-2xl font-black text-orange-600">{bodyData.mm_to_lose} mm</p></div>
                                <div className="w-10 h-10 bg-orange-500/20 rounded-xl flex items-center justify-center text-orange-600"><Scale size={20} /></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-card rounded-[2rem] border border-border p-8 mt-6 shadow-lg"><label className="text-[10px] font-black uppercase text-muted-foreground block mb-3">Observaciones</label><textarea value={bodyData.notes} onChange={e => setBodyData({ ...bodyData, notes: e.target.value })} className="w-full bg-muted border-none rounded-2xl p-4 text-sm font-medium min-h-[120px] focus:ring-2 focus:ring-primary outline-none" placeholder="Añade notas clínicas o de evolución..." /></div>
            </div>
        )
    }

    if (selectedType === 'field') {
        return (
            <div className="space-y-6 pb-20 animate-fade-in max-w-4xl mx-auto">
                <FormHeader title="Pruebas de Campo" color="blue" />
                <div className="card bg-card p-10 rounded-[2.5rem] border border-border shadow-2xl space-y-10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        <div className="space-y-4">
                            <h3 className="text-xs font-black uppercase tracking-[0.2em] text-primary/60 p-2 bg-primary/5 rounded-lg inline-block">Velocidad (Sprint)</h3>
                            <div className="grid grid-cols-3 gap-4">
                                <div><label className="text-[10px] font-black uppercase text-muted-foreground block mb-2">10m</label><input type="number" step="0.01" value={fieldData.sprint_10m} onChange={e => setFieldData({ ...fieldData, sprint_10m: e.target.value })} className="w-full bg-muted border-none rounded-2xl p-4 font-black text-center text-lg" /></div>
                                <div><label className="text-[10px] font-black uppercase text-muted-foreground block mb-2">20m</label><input type="number" step="0.01" value={fieldData.sprint_20m} onChange={e => setFieldData({ ...fieldData, sprint_20m: e.target.value })} className="w-full bg-muted border-none rounded-2xl p-4 font-black text-center text-lg" /></div>
                                <div><label className="text-[10px] font-black uppercase text-muted-foreground block mb-2">30m</label><input type="number" step="0.01" value={fieldData.sprint_30m} onChange={e => setFieldData({ ...fieldData, sprint_30m: e.target.value })} className="w-full bg-muted border-none rounded-2xl p-4 font-black text-center text-lg" /></div>
                            </div>
                        </div>
                        <div className="space-y-4">
                            <h3 className="text-xs font-black uppercase tracking-[0.2em] text-primary/60 p-2 bg-primary/5 rounded-lg inline-block">Resistencia Aeróbica</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="text-[10px] font-black uppercase text-muted-foreground block mb-2">Yo-Yo IR1 (m)</label><input type="number" value={fieldData.yo_yo_ir1_distance} onChange={e => setFieldData({ ...fieldData, yo_yo_ir1_distance: e.target.value })} className="w-full bg-muted border-none rounded-2xl p-4 font-black text-center text-lg" /></div>
                                <div><label className="text-[10px] font-black uppercase text-muted-foreground block mb-2">30-15 IFT (v)</label><input type="number" step="0.1" value={fieldData.ift_30_15_speed} onChange={e => setFieldData({ ...fieldData, ift_30_15_speed: e.target.value })} className="w-full bg-muted border-none rounded-2xl p-4 font-black text-center text-lg" /></div>
                            </div>
                        </div>
                    </div>
                    <button onClick={() => saveGeneric('field_tests', fieldData)} disabled={loading} className="w-full bg-blue-600 text-white py-5 rounded-[2rem] font-black text-xl transition-all hover:scale-[1.01] shadow-2xl flex items-center justify-center gap-3">{loading ? 'Procesando...' : <><Save size={24} /> Registrar Valoración</>}</button>
                </div>
            </div>
        )
    }

    if (selectedType === 'strength') {
        const StrengthCard = ({ title, category, list, setter }: { title: string, category: string, list: any[], setter: any }) => (
            <div className="card bg-card p-8 rounded-[2rem] border border-border shadow-xl">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-sm font-black uppercase text-purple-600 tracking-widest">{title}</h3>
                    <button onClick={() => handleAddTestRow(category as any)} className="flex items-center gap-2 bg-purple-100 dark:bg-purple-900/30 text-purple-600 px-4 py-2 rounded-xl text-xs font-black transition-all hover:scale-105">
                        <Plus size={16} /> AÑADIR PRUEBA
                    </button>
                </div>
                <div className="space-y-4">
                    {list.map((row, idx) => (
                        <div key={idx} className="flex flex-col md:flex-row gap-4 items-end bg-muted/30 dark:bg-slate-900/30 p-5 rounded-2xl border border-border/50 transition-all hover:border-purple-500/30">
                            <div className="w-full md:flex-1">
                                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-2 px-1">Nombre Prueba</label>
                                <select
                                    className="w-full bg-white dark:bg-slate-800 border border-border rounded-xl p-3 font-bold text-sm outline-none focus:ring-2 focus:ring-purple-500/50"
                                    value={row.name}
                                    onChange={(e) => handleUpdateTestRow(category as any, idx, 'name', e.target.value)}
                                >
                                    <option value="" disabled>Selecciona una prueba...</option>
                                    {testTypes.filter(t => t.category === category).map(t => (
                                        <option key={t.id} value={t.name}>{t.name}</option>
                                    ))}
                                    <option value="NEW" className="font-black text-purple-600">+ NUEVA PRUEBA...</option>
                                </select>
                            </div>

                            <div className="flex-shrink-0">
                                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-2 px-1 text-center">Modo</label>
                                <button
                                    onClick={() => handleUpdateTestRow(category as any, idx, 'is_unilateral', !row.is_unilateral)}
                                    className={`px-4 py-3 rounded-xl font-black text-[10px] uppercase transition-all shadow-sm border border-black/5 ${row.is_unilateral ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200'}`}
                                >
                                    {row.is_unilateral ? 'Unilateral' : 'Bilateral'}
                                </button>
                            </div>

                            <div className="flex gap-2 w-full md:w-auto">
                                {row.is_unilateral ? (
                                    <>
                                        <div className="flex-1 md:w-24">
                                            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-2 px-1 text-center">Izq</label>
                                            <input
                                                type="number"
                                                className="w-full bg-white dark:bg-slate-800 border border-border rounded-xl p-3 font-black text-center text-sm outline-none focus:ring-2 focus:ring-purple-500/50"
                                                value={row.value_left}
                                                onChange={(e) => handleUpdateTestRow(category as any, idx, 'value_left', e.target.value)}
                                                placeholder="0"
                                            />
                                        </div>
                                        <div className="flex-1 md:w-24">
                                            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-2 px-1 text-center">Der</label>
                                            <input
                                                type="number"
                                                className="w-full bg-white dark:bg-slate-800 border border-border rounded-xl p-3 font-black text-center text-sm outline-none focus:ring-2 focus:ring-purple-500/50"
                                                value={row.value_right}
                                                onChange={(e) => handleUpdateTestRow(category as any, idx, 'value_right', e.target.value)}
                                                placeholder="0"
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <div className="w-full md:w-32">
                                        <label className="text-[10px] font-black uppercase text-muted-foreground block mb-2 px-1 text-center">Bilateral (Total)</label>
                                        <input
                                            type="number"
                                            className="w-full bg-white dark:bg-slate-800 border border-border rounded-xl p-3 font-black text-center text-sm outline-none focus:ring-2 focus:ring-purple-500/50"
                                            value={row.value_bilateral}
                                            onChange={(e) => handleUpdateTestRow(category as any, idx, 'value_bilateral', e.target.value)}
                                            placeholder="0"
                                        />
                                    </div>
                                )}
                            </div>

                            <button onClick={() => handleRemoveTestRow(category as any, idx)} className="p-3 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors mb-0.5">
                                <X size={20} />
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        )

        return (
            <div className="space-y-6 pb-20 animate-fade-in max-w-6xl mx-auto">
                <FormHeader title="Fuerza Máxima e Isométrica" color="purple" />

                <div className="grid grid-cols-1 gap-8">
                    <StrengthCard title="Fuerza Máxima (RM/KG)" category="max_strength" list={maxStrengthTests} setter={setMaxStrengthTests} />
                    <StrengthCard title="Fuerza Isométrica (N)" category="isometric" list={isometricTests} setter={setIsometricTests} />
                </div>

                {/* Modal Nueva Prueba */}
                {showNewTypeInput && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-6 animate-fade-in">
                        <div className="bg-white dark:bg-slate-900 border border-border rounded-[2.5rem] p-10 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
                            <h4 className="text-2xl font-black mb-2 text-foreground">Nueva Prueba</h4>
                            <p className="text-sm text-muted-foreground mb-8 font-medium">Introduce el nombre de la nueva prueba para {showNewTypeInput.category === 'max_strength' ? 'Fuerza Máxima' : 'Isométrica'}.</p>
                            <input
                                autoFocus
                                className="w-full bg-muted border border-border rounded-2xl p-4 font-black text-xl mb-8 outline-none focus:ring-4 focus:ring-purple-500/20"
                                placeholder="Ej: Hip Thrust, Prensa..."
                                value={newTypeName}
                                onChange={(e) => setNewTypeName(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleCreateNewType()}
                            />
                            <div className="flex gap-4">
                                <button onClick={() => { setShowNewTypeInput(null); setNewTypeName(''); }} className="flex-1 py-4 rounded-2xl font-black text-xs bg-muted text-muted-foreground hover:bg-muted/80 transition-all uppercase tracking-widest border border-border">CANCELAR</button>
                                <button onClick={handleCreateNewType} className="flex-1 py-4 rounded-2xl font-black text-xs bg-purple-600 text-white hover:bg-purple-700 transition-all shadow-lg hover:shadow-purple-500/30 uppercase tracking-widest">CREAR PRUEBA</button>
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex flex-col gap-4">
                    <div className="bg-card rounded-[2rem] border border-border p-6 shadow-lg">
                        <label className="text-[10px] font-black uppercase text-muted-foreground block mb-2">Notas de Fuerza</label>
                        <textarea
                            value={strengthData.notes}
                            onChange={e => setStrengthData({ ...strengthData, notes: e.target.value })}
                            className="w-full bg-muted/50 border-none rounded-2xl p-4 text-sm font-medium min-h-[80px] focus:ring-2 focus:ring-purple-500 outline-none"
                            placeholder="Observaciones sobre la ejecución o sensaciones..."
                        />
                    </div>
                    <button onClick={handleSaveStrength} disabled={loading} className="w-full bg-blue-600 text-white py-6 rounded-[2rem] font-black text-xl shadow-2xl transition-all hover:scale-[1.01] active:translate-y-1">
                        {loading ? 'Guardando...' : 'Finalizar Valoración de Fuerza'}
                    </button>
                </div>
            </div>
        )
    }

    if (selectedType === 'jump') {
        return (
            <div className="space-y-6 pb-20 animate-fade-in max-w-5xl mx-auto">
                <FormHeader title="Salto Vertical" color="emerald" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-emerald-600 p-8 rounded-[2.5rem] text-white shadow-2xl">
                        <h3 className="text-2xl font-black mb-6">CMJ (Countermovement)</h3>
                        <div className="space-y-6">
                            <div><label className="text-[10px] font-black uppercase opacity-60">Altura (cm)</label><input type="number" step="0.1" value={jumpData.cmj_height} onChange={e => setJumpData({ ...jumpData, cmj_height: e.target.value })} className="w-full bg-white/10 border-none rounded-2xl p-4 font-black text-2xl" /></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="text-[10px] font-black uppercase opacity-60">Potencia (W)</label><input type="number" value={jumpData.cmj_peak_power} onChange={e => setJumpData({ ...jumpData, cmj_peak_power: e.target.value })} className="w-full bg-white/10 border-none rounded-xl p-3 font-bold" /></div>
                                <div><label className="text-[10px] font-black uppercase opacity-60">RSI Mod</label><input type="number" step="0.01" value={jumpData.cmj_rsi_mod} onChange={e => setJumpData({ ...jumpData, cmj_rsi_mod: e.target.value })} className="w-full bg-white/10 border-none rounded-xl p-3 font-bold" /></div>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-6">
                        <div className="bg-card p-6 rounded-[2rem] border border-border shadow-xl">
                            <h3 className="text-xs font-black uppercase text-emerald-600 mb-4">SJ (Squat Jump)</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="text-[10px] font-black uppercase text-muted-foreground block mb-2">Altura (cm)</label><input type="number" step="0.1" value={jumpData.sj_height} onChange={e => setJumpData({ ...jumpData, sj_height: e.target.value })} className="w-full bg-muted border-none rounded-xl p-3 font-black" /></div>
                                <div><label className="text-[10px] font-black uppercase text-muted-foreground block mb-2">W/kg</label><input type="number" step="0.1" value={jumpData.sj_peak_power_kg} onChange={e => setJumpData({ ...jumpData, sj_peak_power_kg: e.target.value })} className="w-full bg-muted border-none rounded-xl p-3 font-black" /></div>
                            </div>
                        </div>
                        <div className="bg-card p-6 rounded-[2rem] border border-border shadow-xl">
                            <h3 className="text-xs font-black uppercase text-emerald-600 mb-4">DJ (Drop Jump)</h3>
                            <div className="grid grid-cols-3 gap-3">
                                <div><label className="text-[10px] font-black text-muted-foreground block mb-1">H (cm)</label><input type="number" value={jumpData.dj_height} onChange={e => setJumpData({ ...jumpData, dj_height: e.target.value })} className="w-full bg-muted border-none rounded-lg p-2 font-bold text-center" /></div>
                                <div><label className="text-[10px] font-black text-muted-foreground block mb-1">CT (ms)</label><input type="number" value={jumpData.dj_contact_time} onChange={e => setJumpData({ ...jumpData, dj_contact_time: e.target.value })} className="w-full bg-muted border-none rounded-lg p-2 font-bold text-center" /></div>
                                <div><label className="text-[10px] font-black text-muted-foreground block mb-1">RSI</label><input type="number" value={jumpData.dj_rsi} onChange={e => setJumpData({ ...jumpData, dj_rsi: e.target.value })} className="w-full bg-muted border-none rounded-lg p-2 font-bold text-center" /></div>
                            </div>
                        </div>
                    </div>
                </div>
                <button onClick={() => saveGeneric('jump_tests', jumpData)} disabled={loading} className="w-full bg-blue-600 text-white py-5 rounded-[2rem] font-black text-xl shadow-2xl mt-6">{loading ? 'Guardando...' : 'Finalizar Saltos'}</button>
            </div>
        )
    }

    if (selectedType === 'mobility') {
        const toggleOKKO = (current: string) => current === 'OK' ? 'KO' : 'OK'
        const toggleSINO = (current: string) => current === 'SÍ' ? 'NO' : 'SÍ'

        const SelectOKKO = ({ value, onChange, label }: { value: string, onChange: (v: string) => void, label?: string }) => (
            <button
                onClick={() => onChange(toggleOKKO(value))}
                className={`w-full py-2 rounded-lg font-black text-xs transition-all shadow-sm border border-black/10 ${value === 'OK' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'}`}
            >
                {label || value}
            </button>
        )

        const SelectSINO = ({ value, onChange, label, inverse = false }: { value: string, onChange: (v: string) => void, label?: string, inverse?: boolean }) => {
            // inverse = true means SÍ is good (green), false means SÍ is bad (red)
            // Based on images: Anterior Glide SÍ is RED.
            const isBad = value === 'SÍ'
            const bgColor = isBad ? (inverse ? 'bg-green-500' : 'bg-red-500') : (inverse ? 'bg-red-500' : 'bg-green-500')
            return (
                <button
                    onClick={() => onChange(toggleSINO(value))}
                    className={`w-full py-2 rounded-lg font-black text-xs transition-all shadow-sm border border-black/10 ${bgColor} text-white`}
                >
                    {label || value}
                </button>
            )
        }

        return (
            <div className="space-y-6 pb-20 animate-fade-in max-w-6xl mx-auto">
                <div className="flex items-center justify-between sticky top-0 bg-background/80 backdrop-blur-md z-20 py-4 border-b border-border/50">
                    <div><h1 className="text-3xl font-black">Movilidad y ROM</h1><p className="text-primary font-bold text-xs uppercase tracking-widest">{currentPlayerName}</p></div>
                    <div className="flex gap-4">
                        <button onClick={() => setStep(1)} className="px-5 py-2.5 rounded-xl border border-border hover:bg-muted font-bold">Cancelar</button>
                        <button onClick={() => saveGeneric('mobility_assessments', mobilityData)} disabled={loading} className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow-lg flex items-center gap-2"><Save size={18} />Guardar</button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {/* Aspectos Posturales */}
                    <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-lg transition-all hover:shadow-xl">
                        <div className="bg-white dark:bg-slate-800 p-4 border-b border-border">
                            <h3 className="font-black text-sm text-foreground uppercase">Aspectos Posturales</h3>
                        </div>
                        <div className="p-3 space-y-2 bg-white/50 dark:bg-slate-900/50">
                            {[
                                { id: 'aspecto_postural_anterior_glide', name: 'Anterior glide' },
                                { id: 'aspecto_postural_anteversion_pelvica', name: 'Anteversión pélvica' },
                                { id: 'aspecto_postural_retroversion_pelvica', name: 'Retroversión pélvica' },
                                { id: 'aspecto_postural_hiperextension_rodillas', name: 'Hiperextensión rodillas' },
                                { id: 'aspecto_postural_hipercifosis_toracica', name: 'Hipercifosis torácica' },
                                { id: 'aspecto_postural_alteracion_frontal', name: 'Alteración frontal' },
                            ].map(item => (
                                <div key={item.id} className="grid grid-cols-3 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                    <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground">{item.name}</span>
                                    <SelectSINO
                                        value={(mobilityData as any)[item.id]}
                                        onChange={v => setMobilityData({ ...mobilityData, [item.id]: v })}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Movilidad de Caderas */}
                    <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-lg transition-all hover:shadow-xl">
                        <div className="bg-white dark:bg-slate-800 border-b border-border">
                            <div className="grid grid-cols-4 items-center px-3 py-3">
                                <h3 className="col-span-2 font-black text-xs text-foreground uppercase">Movilidad de Caderas</h3>
                                <span className="text-[9px] font-black text-slate-400 uppercase text-center">Pierna Izq</span>
                                <span className="text-[9px] font-black text-slate-400 uppercase text-center">Pierna Der</span>
                            </div>
                        </div>
                        <div className="p-3 space-y-2 bg-white/50 dark:bg-slate-900/50">
                            {[
                                { name: 'Flexión', id: 'hip_flexion' },
                                { name: 'RI 90', id: 'hip_ri_90' },
                                { name: 'RE 90', id: 'hip_re_90' },
                                { name: 'RI Prono', id: 'hip_ri_prono' },
                                { name: 'RE prono', id: 'hip_re_prono' },
                                { name: 'Total 90', id: 'hip_total_90' },
                                { name: 'Total prono', id: 'hip_total_prono' },
                                { name: 'KFOT', id: 'hip_kfot' },
                                { name: 'Aducción', id: 'hip_adduction' },
                            ].map(item => (
                                <div key={item.id} className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                    <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground">{item.name}</span>
                                    <input
                                        type="number"
                                        value={(mobilityData as any)[`${item.id}_left`]}
                                        onChange={e => setMobilityData({ ...mobilityData, [`${item.id}_left`]: e.target.value })}
                                        className="bg-card text-foreground font-bold text-center h-full border-l border-r border-border text-xs py-2 w-full focus:outline-none focus:bg-muted transition-colors"
                                        placeholder="L"
                                    />
                                    <input
                                        type="number"
                                        value={(mobilityData as any)[`${item.id}_right`]}
                                        onChange={e => setMobilityData({ ...mobilityData, [`${item.id}_right`]: e.target.value })}
                                        className="bg-card text-foreground font-bold text-center h-full text-xs py-2 w-full focus:outline-none focus:bg-muted transition-colors"
                                        placeholder="R"
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Otras Movilidades */}
                    <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-lg transition-all hover:shadow-xl">
                        <div className="bg-white dark:bg-slate-800 border-b border-border">
                            <div className="grid grid-cols-4 items-center px-3 py-3">
                                <h3 className="col-span-2 font-black text-xs text-foreground uppercase">Otras Movilidades</h3>
                                <span className="text-[9px] font-black text-slate-400 uppercase text-center">Pierna Izq</span>
                                <span className="text-[9px] font-black text-slate-400 uppercase text-center">Pierna Der</span>
                            </div>
                        </div>
                        <div className="p-3 space-y-2 bg-white/50 dark:bg-slate-900/50">
                            {[
                                { name: 'AKE test (Jurdan)', id: 'ake_test' },
                                { name: 'Hip Jurdan', id: 'hip_jurdan' },
                                { name: 'Knee Jurdan', id: 'knee_jurdan' },
                                { name: 'Ángulo Jurdan', id: 'angle_jurdan' },
                                { name: 'Lunge test', id: 'lunge_test' },
                                { name: 'Ankle SDT', id: 'ankle_sdt' },
                            ].map(item => (
                                <div key={item.id} className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                    <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground">{item.name}</span>
                                    <input
                                        type="number"
                                        value={(mobilityData as any)[`${item.id}_left`]}
                                        onChange={e => setMobilityData({ ...mobilityData, [`${item.id}_left`]: e.target.value })}
                                        className="bg-card text-foreground font-bold text-center h-full border-l border-r border-border text-xs py-2 w-full focus:outline-none focus:bg-muted transition-colors"
                                        placeholder="L"
                                    />
                                    <input
                                        type="number"
                                        value={(mobilityData as any)[`${item.id}_right`]}
                                        onChange={e => setMobilityData({ ...mobilityData, [`${item.id}_right`]: e.target.value })}
                                        className="bg-card text-foreground font-bold text-center h-full text-xs py-2 w-full focus:outline-none focus:bg-muted transition-colors"
                                        placeholder="R"
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Aspectos Cinemáticos */}
                    <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-lg transition-all hover:shadow-xl">
                        <div className="bg-white dark:bg-slate-800 border-b border-border">
                            <div className="grid grid-cols-4 items-center px-3 py-3">
                                <h3 className="col-span-2 font-black text-xs text-foreground uppercase">Aspectos Cinemáticos</h3>
                                <span className="text-[9px] font-black text-slate-400 uppercase text-center">Pierna Izq</span>
                                <span className="text-[9px] font-black text-slate-400 uppercase text-center">Pierna Der</span>
                            </div>
                        </div>
                        <div className="p-3 space-y-2 bg-white/50 dark:bg-slate-900/50">
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Lateral Swift SDT</span>
                                <SelectSINO value={mobilityData.cinematic_lateral_swift_sdt_left} onChange={v => setMobilityData({ ...mobilityData, cinematic_lateral_swift_sdt_left: v })} />
                                <SelectSINO value={mobilityData.cinematic_lateral_swift_sdt_right} onChange={v => setMobilityData({ ...mobilityData, cinematic_lateral_swift_sdt_right: v })} inverse={true} />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Drop pélvico SDT</span>
                                <SelectSINO value={mobilityData.cinematic_drop_pelvico_sdt_left} onChange={v => setMobilityData({ ...mobilityData, cinematic_drop_pelvico_sdt_left: v })} />
                                <SelectSINO value={mobilityData.cinematic_drop_pelvico_sdt_right} onChange={v => setMobilityData({ ...mobilityData, cinematic_drop_pelvico_sdt_right: v })} inverse={true} />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Valgo rodilla SDT</span>
                                <SelectSINO value={mobilityData.cinematic_valgo_rodilla_sdt_left} onChange={v => setMobilityData({ ...mobilityData, cinematic_valgo_rodilla_sdt_left: v })} />
                                <SelectSINO value={mobilityData.cinematic_valgo_rodilla_sdt_right} onChange={v => setMobilityData({ ...mobilityData, cinematic_valgo_rodilla_sdt_right: v })} inverse={true} />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Knee flexión SDT</span>
                                <input type="number" value={mobilityData.cinematic_knee_flexion_sdt_left} onChange={e => setMobilityData({ ...mobilityData, cinematic_knee_flexion_sdt_left: e.target.value })} className="bg-card text-foreground font-bold text-center h-full border-l border-r border-border text-xs py-2 w-full focus:outline-none focus:bg-muted" />
                                <input type="number" value={mobilityData.cinematic_knee_flexion_sdt_right} onChange={e => setMobilityData({ ...mobilityData, cinematic_knee_flexion_sdt_right: e.target.value })} className="bg-card text-foreground font-bold text-center h-full text-xs py-2 w-full focus:outline-none focus:bg-muted" />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Knee flexión SQ</span>
                                <input type="number" value={mobilityData.cinematic_knee_flexion_sq_left} onChange={e => setMobilityData({ ...mobilityData, cinematic_knee_flexion_sq_left: e.target.value })} className="bg-card text-foreground font-bold text-center h-full border-l border-r border-border text-xs py-2 w-full focus:outline-none focus:bg-muted" />
                                <input type="number" value={mobilityData.cinematic_knee_flexion_sq_right} onChange={e => setMobilityData({ ...mobilityData, cinematic_knee_flexion_sq_right: e.target.value })} className="bg-card text-foreground font-bold text-center h-full text-xs py-2 w-full focus:outline-none focus:bg-muted" />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-3 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Trunk inclination SQ</span>
                                <input type="number" value={mobilityData.cinematic_trunk_inclination_sq} onChange={e => setMobilityData({ ...mobilityData, cinematic_trunk_inclination_sq: e.target.value })} className="bg-card text-foreground font-bold text-center h-full text-xs py-2 w-full focus:outline-none focus:bg-muted" />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-3 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Toe touch</span>
                                <SelectOKKO value={mobilityData.toe_touch} onChange={v => setMobilityData({ ...mobilityData, toe_touch: v })} />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-3 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Global extension</span>
                                <SelectOKKO value={mobilityData.global_extension} onChange={v => setMobilityData({ ...mobilityData, global_extension: v })} />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Side bend</span>
                                <SelectSINO value={mobilityData.side_bend_left} onChange={v => setMobilityData({ ...mobilityData, side_bend_left: v })} />
                                <SelectSINO value={mobilityData.side_bend_right} onChange={v => setMobilityData({ ...mobilityData, side_bend_right: v })} inverse={true} />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-3 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Asimetría side bend</span>
                                <SelectSINO value={mobilityData.cinematic_asimetria_side_bend} onChange={v => setMobilityData({ ...mobilityData, cinematic_asimetria_side_bend: v })} inverse={true} />
                            </div>
                            <div className="grid grid-cols-4 items-center border border-border rounded-xl overflow-hidden bg-card shadow-sm">
                                <span className="col-span-2 px-3 py-2 text-[11px] font-bold text-foreground uppercase">Single leg stand</span>
                                <SelectOKKO value={mobilityData.cinematic_single_leg_stand_left} onChange={v => setMobilityData({ ...mobilityData, cinematic_single_leg_stand_left: v })} />
                                <SelectOKKO value={mobilityData.cinematic_single_leg_stand_right} onChange={v => setMobilityData({ ...mobilityData, cinematic_single_leg_stand_right: v })} />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-card rounded-[2rem] border border-border p-8 mt-6 shadow-lg">
                    <label className="text-[10px] font-black uppercase text-muted-foreground block mb-3">Observaciones</label>
                    <textarea value={mobilityData.notes} onChange={e => setMobilityData({ ...mobilityData, notes: e.target.value })} className="w-full bg-muted border-none rounded-2xl p-4 text-sm font-medium min-h-[120px] focus:ring-2 focus:ring-primary outline-none" placeholder="Añade notas de movilidad..." />
                </div>
            </div>
        )
    }

    if (selectedType === 'vald') {
        return (
            <div className="space-y-6 pb-20 animate-fade-in max-w-4xl mx-auto">
                <FormHeader title="VALD Performance" color="indigo" />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    {/* Device & Test configuration */}
                    <div className="bg-card p-6 rounded-[2rem] border border-border shadow-xl space-y-4">
                        <h3 className="text-[10px] font-black uppercase text-indigo-600 tracking-widest">Dispositivo y Test</h3>
                        <div className="space-y-3">
                            <select
                                value={valdData.device}
                                onChange={e => setValdData({ ...valdData, device: e.target.value })}
                                className="w-full bg-muted border-none rounded-xl p-3 font-bold text-sm"
                            >
                                <option value="ForceFrame">ForceFrame</option>
                                <option value="DynaMo">DynaMo</option>
                                <option value="ForceDecks">ForceDecks</option>
                            </select>
                            <select
                                value={valdData.test_type}
                                onChange={e => setValdData({ ...valdData, test_type: e.target.value })}
                                className="w-full bg-muted border-none rounded-xl p-3 font-bold text-sm"
                            >
                                <option value="Strength">Fuerza Isométrica / Dinámica</option>
                                <option value="ROM">Rango de Movimiento (ROM)</option>
                                <option value="Jump">Salto (Potencia/Fuerza)</option>
                            </select>
                            <input
                                placeholder="Movimiento (ej: Hip Adduction)"
                                value={valdData.movement}
                                onChange={e => setValdData({ ...valdData, movement: e.target.value })}
                                className="w-full bg-muted border-none rounded-xl p-3 text-sm font-bold"
                            />
                        </div>
                    </div>

                    <div className="bg-card p-6 rounded-[2rem] border border-border shadow-xl space-y-4">
                        <h3 className="text-[10px] font-black uppercase text-indigo-600 tracking-widest">Posición y Dirección</h3>
                        <div className="space-y-3">
                            <input
                                placeholder="Posición (ej: Supine, Seated)"
                                value={valdData.position}
                                onChange={e => setValdData({ ...valdData, position: e.target.value })}
                                className="w-full bg-muted border-none rounded-xl p-3 text-sm font-bold"
                            />
                            <select
                                value={valdData.direction}
                                onChange={e => setValdData({ ...valdData, direction: e.target.value })}
                                className="w-full bg-muted border-none rounded-xl p-3 font-bold text-sm"
                            >
                                <option value="Squeeze">Squeeze (Apretar)</option>
                                <option value="Pull">Pull (Tirar)</option>
                                <option value="Neutral">Neutral</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="bg-card p-8 rounded-[2.5rem] border border-border shadow-2xl space-y-8">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">Izquierda (N/°)</label>
                            <input type="number" step="0.1" value={valdData.left_value} onChange={e => setValdData({ ...valdData, left_value: e.target.value })} className="w-full bg-muted border-none rounded-2xl p-4 font-black text-center text-xl text-indigo-600" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">Derecha (N/°)</label>
                            <input type="number" step="0.1" value={valdData.right_value} onChange={e => setValdData({ ...valdData, right_value: e.target.value })} className="w-full bg-muted border-none rounded-2xl p-4 font-black text-center text-xl text-indigo-600" />
                        </div>
                        <div className="space-y-2 col-span-2 md:col-span-1">
                            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">Asimetría (%)</label>
                            <input type="number" step="0.1" value={valdData.imbalance_pct} onChange={e => setValdData({ ...valdData, imbalance_pct: e.target.value })} className="w-full bg-indigo-50 dark:bg-indigo-900/20 border-none rounded-2xl p-4 font-black text-center text-xl text-indigo-700 dark:text-indigo-300" />
                        </div>
                    </div>

                    {valdData.test_type === 'Strength' && (
                        <div className="grid grid-cols-2 gap-6 pt-4 border-t border-border">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">RFD Izq (N/s)</label>
                                <input type="number" step="1" value={valdData.left_rfd} onChange={e => setValdData({ ...valdData, left_rfd: e.target.value })} className="w-full bg-muted/50 border-none rounded-xl p-3 font-bold text-center" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">RFD Der (N/s)</label>
                                <input type="number" step="1" value={valdData.right_rfd} onChange={e => setValdData({ ...valdData, right_rfd: e.target.value })} className="w-full bg-muted/50 border-none rounded-xl p-3 font-bold text-center" />
                            </div>
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">Notas del Test</label>
                        <textarea value={valdData.notes} onChange={e => setValdData({ ...valdData, notes: e.target.value })} className="w-full bg-muted border-none rounded-xl p-4 text-sm font-medium min-h-[80px]" placeholder="Observaciones específicas de esta ejecución..." />
                    </div>

                    <button onClick={() => {
                        const { device, test_type, movement, direction, position, left_value, right_value, neutral_value, imbalance_pct, left_rfd, right_rfd, notes } = valdData;
                        const dataToSave = {
                            device,
                            test_type,
                            movement,
                            direction,
                            position,
                            left_value,
                            right_value,
                            neutral_value,
                            imbalance_pct,
                            left_rfd,
                            right_rfd,
                            notes
                        };
                        saveGeneric('vald_tests', dataToSave);
                    }} disabled={loading} className="w-full bg-blue-600 text-white py-5 rounded-[2rem] font-black text-xl shadow-2xl flex items-center justify-center gap-3">
                        {loading ? 'Sincronizando...' : <><Shield size={24} /> Registrar en VALD Hub</>}
                    </button>
                </div>
            </div>
        )
    }

    if (selectedType === 'sprint') {
        return (
            <div className="space-y-6 pb-20 animate-fade-in max-w-6xl mx-auto">
                <FormHeader title="Cinemática de Sprint" color="orange" />
                <div className="card bg-card p-4 md:p-8 rounded-[2.5rem] border border-border shadow-xl">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left min-w-[600px]">
                            <thead className="bg-muted text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                <tr><th className="p-4 rounded-tl-2xl">Parámetro (°)</th><th className="p-4 text-center">Izquierda</th><th className="p-4 text-center">Derecha</th><th className="p-4 text-center rounded-tr-2xl">Asimetría</th></tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {['butt_kicking', 'hip_recovery', 'trunk_inclination', 'alpha_tandem', 'foot_distance', 'alpha_knee_support', 'alpha_ankle_support'].map(p => (
                                    <tr key={p} className="hover:bg-muted/30">
                                        <td className="p-4 font-bold capitalize text-sm">{p.replace(/_/g, ' ')}</td>
                                        <td className="p-2"><input type="number" value={(sprintData as any)[`${p}_left`]} onChange={e => setSprintData({ ...sprintData, [`${p}_left`]: e.target.value })} className="w-full bg-orange-50 dark:bg-orange-900/10 border-none rounded-xl p-3 text-center font-black text-orange-600" /></td>
                                        <td className="p-2"><input type="number" value={(sprintData as any)[`${p}_right`]} onChange={e => setSprintData({ ...sprintData, [`${p}_right`]: e.target.value })} className="w-full bg-orange-50 dark:bg-orange-900/10 border-none rounded-xl p-3 text-center font-black text-orange-600" /></td>
                                        <td className="p-4 text-center font-mono text-xs text-muted-foreground">--</td>
                                    </tr>
                                ))}
                                <tr>
                                    <td className="p-4 font-bold text-sm">Heel Strike (Talón)</td>
                                    <td className="p-2"><select value={sprintData.heel_strike_left} onChange={e => setSprintData({ ...sprintData, heel_strike_left: e.target.value })} className="w-full bg-muted border-none rounded-xl p-3 font-bold text-center"><option value="SÍ">SÍ</option><option value="NO">NO</option></select></td>
                                    <td className="p-2"><select value={sprintData.heel_strike_right} onChange={e => setSprintData({ ...sprintData, heel_strike_right: e.target.value })} className="w-full bg-muted border-none rounded-xl p-3 font-bold text-center"><option value="SÍ">SÍ</option><option value="NO">NO</option></select></td>
                                    <td></td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <button onClick={() => saveGeneric('sprint_kinematics', sprintData)} disabled={loading} className="w-full bg-blue-600 text-white py-5 rounded-[2rem] font-black text-xl shadow-2xl mt-8">{loading ? 'Procesando...' : 'Finalizar Biomecánica'}</button>
                </div>
            </div>
        )
    }

    return (
        <div className="text-center py-20 animate-fade-in"><h1 className="text-2xl font-black mb-4 opacity-20">Tipo de prueba no reconocido</h1><button onClick={() => setStep(1)} className="px-8 py-3 bg-primary text-white rounded-2xl font-black">Volver</button></div>
    )
}
