'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import {
    Save,
    X,
    Calendar,
    User,
    Activity,
    Zap,
    Dumbbell,
    Target,
    ChevronDown,
    Check,
    AlertCircle
} from 'lucide-react'
import Image from 'next/image'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface AssessmentFormProps {
    players: any[]
    initialData?: any
    isEditing?: boolean
}

export default function AssessmentForm({ players, initialData, isEditing = false }: AssessmentFormProps) {
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const router = useRouter()
    const supabase = createClient()
    const { organizationId } = useOrganizationId()

    const [selectedPlayerId, setSelectedPlayerId] = useState(initialData?.player_id || '')
    const [formData, setFormData] = useState({
        assessment_date: initialData?.assessment_date || new Date().toISOString().split('T')[0],

        // PRUEBAS DE CAMPO
        field_10m: initialData?.field_10m || '',
        field_30m: initialData?.field_30m || '',
        field_30_15_ift_speed: initialData?.field_30_15_ift_speed || '',
        field_30_15_ift_vo2max: initialData?.field_30_15_ift_vo2max || '',

        // CMJump
        cmj_height: initialData?.cmj_height || '',
        cmj_contraction_time: initialData?.cmj_contraction_time || '',
        cmj_rsi_mod: initialData?.cmj_rsi_mod || '',
        cmj_ft_ct: initialData?.cmj_ft_ct || '',
        cmj_ecc_peak_velocity: initialData?.cmj_ecc_peak_velocity || '',
        cmj_ecc_peak_power_kg: initialData?.cmj_ecc_peak_power_kg || '',
        cmj_edrfd_kg: initialData?.cmj_edrfd_kg || '',
        cmj_conc_impulse_100ms: initialData?.cmj_conc_impulse_100ms || '',
        cmj_peak_power: initialData?.cmj_peak_power || '',

        // FUERZA GENERAL
        fgen_rm_sq: initialData?.fgen_rm_sq || '',
        fgen_rm_bp: initialData?.fgen_rm_bp || '',
        fgen_rm_pd: initialData?.fgen_rm_pd || '',
        fgen_hip_extensors_l: initialData?.fgen_hip_extensors_l || '',
        fgen_hip_extensors_r: initialData?.fgen_hip_extensors_r || '',
        fgen_knee_extensors_l: initialData?.fgen_knee_extensors_l || '',
        fgen_knee_extensors_r: initialData?.fgen_knee_extensors_r || '',
        fgen_ankle_extensors_l: initialData?.fgen_ankle_extensors_l || '',
        fgen_ankle_extensors_r: initialData?.fgen_ankle_extensors_r || '',

        // ASPECTOS POSTURALES
        post_anterior_glide: initialData?.post_anterior_glide || '',
        post_anteversion_pelvica: initialData?.post_anteversion_pelvica || '',
        post_retroversion_pelvica: initialData?.post_retroversion_pelvica || '',
        post_hiperextension_rodillas: initialData?.post_hiperextension_rodillas || '',
        post_hipercifosis_toracica: initialData?.post_hipercifosis_toracica || '',
        post_alteracion_frontal: initialData?.post_alteracion_frontal || '',

        // ASPECTOS CINEMÁTICOS
        cin_lat_swift_sdt_l: initialData?.cin_lat_swift_sdt_l || '',
        cin_lat_swift_sdt_r: initialData?.cin_lat_swift_sdt_r || '',
        cin_drop_pelvico_sdt_l: initialData?.cin_drop_pelvico_sdt_l || '',
        cin_drop_pelvico_sdt_r: initialData?.cin_drop_pelvico_sdt_r || '',
        cin_valgo_rodilla_sdt_l: initialData?.cin_valgo_rodilla_sdt_l || '',
        cin_valgo_rodilla_sdt_r: initialData?.cin_valgo_rodilla_sdt_r || '',
        cin_knee_flexion_sdt_l: initialData?.cin_knee_flexion_sdt_l || '',
        cin_knee_flexion_sdt_r: initialData?.cin_knee_flexion_sdt_r || '',
        cin_knee_flexion_sq_l: initialData?.cin_knee_flexion_sq_l || '',
        cin_knee_flexion_sq_r: initialData?.cin_knee_flexion_sq_r || '',
        cin_trunk_inclination_sq: initialData?.cin_trunk_inclination_sq || '',
        cin_toe_touch: initialData?.cin_toe_touch || '',
        cin_global_extension: initialData?.cin_global_extension || '',
        cin_asimetria_side_bend: initialData?.cin_asimetria_side_bend || '',
        cin_single_leg_stand_l: initialData?.cin_single_leg_stand_l || '',
        cin_single_leg_stand_r: initialData?.cin_single_leg_stand_r || '',

        // CINEMÁTICA DEL SPRINT
        sprint_butt_kicking_l: initialData?.sprint_butt_kicking_l || '',
        sprint_butt_kicking_r: initialData?.sprint_butt_kicking_r || '',
        sprint_cadera_recobro_l: initialData?.sprint_cadera_recobro_l || '',
        sprint_cadera_recobro_r: initialData?.sprint_cadera_recobro_r || '',
        sprint_inclinacion_tronco_l: initialData?.sprint_inclinacion_tronco_l || '',
        sprint_inclinacion_tronco_r: initialData?.sprint_inclinacion_tronco_r || '',
        sprint_alpha_tandem_l: initialData?.sprint_alpha_tandem_l || '',
        sprint_alpha_tandem_r: initialData?.sprint_alpha_tandem_r || '',
        sprint_dist_pie_apoyo_l: initialData?.sprint_dist_pie_apoyo_l || '',
        sprint_dist_pie_apoyo_r: initialData?.sprint_dist_pie_apoyo_r || '',
        sprint_alpha_knee_support_l: initialData?.sprint_alpha_knee_support_l || '',
        sprint_alpha_knee_support_r: initialData?.sprint_alpha_knee_support_r || '',
        sprint_alpha_ankle_support_l: initialData?.sprint_alpha_ankle_support_l || '',
        sprint_alpha_ankle_support_r: initialData?.sprint_alpha_ankle_support_r || '',
        sprint_talon_l: initialData?.sprint_talon_l || '',
        sprint_talon_r: initialData?.sprint_talon_r || '',

        // MOVILIDAD DE CADERAS
        hip_flexion_l: initialData?.hip_flexion_l || '',
        hip_flexion_r: initialData?.hip_flexion_r || '',
        hip_ri_90_l: initialData?.hip_ri_90_l || '',
        hip_ri_90_r: initialData?.hip_ri_90_r || '',
        hip_re_90_l: initialData?.hip_re_90_l || '',
        hip_re_90_r: initialData?.hip_re_90_r || '',
        hip_ri_prono_l: initialData?.hip_ri_prono_l || '',
        hip_ri_prono_r: initialData?.hip_ri_prono_r || '',
        hip_re_prono_l: initialData?.hip_re_prono_l || '',
        hip_re_prono_r: initialData?.hip_re_prono_r || '',
        hip_total_90_l: initialData?.hip_total_90_l || '',
        hip_total_90_r: initialData?.hip_total_90_r || '',
        hip_total_prono_l: initialData?.hip_total_prono_l || '',
        hip_total_prono_r: initialData?.hip_total_prono_r || '',
        hip_kfot_l: initialData?.hip_kfot_l || '',
        hip_kfot_r: initialData?.hip_kfot_r || '',
        hip_aduccion_l: initialData?.hip_aduccion_l || '',
        hip_aduccion_r: initialData?.hip_aduccion_r || '',

        // OTRAS MOVILIDADES
        mov_ake_test_l: initialData?.mov_ake_test_l || '',
        mov_ake_test_r: initialData?.mov_ake_test_r || '',
        mov_hip_jurdan_l: initialData?.mov_hip_jurdan_l || '',
        mov_hip_jurdan_r: initialData?.mov_hip_jurdan_r || '',
        mov_knee_jurdan_l: initialData?.mov_knee_jurdan_l || '',
        mov_knee_jurdan_r: initialData?.mov_knee_jurdan_r || '',
        mov_angulo_jurdan_l: initialData?.mov_angulo_jurdan_l || '',
        mov_angulo_jurdan_r: initialData?.mov_angulo_jurdan_r || '',
        mov_lunge_test_l: initialData?.mov_lunge_test_l || '',
        mov_lunge_test_r: initialData?.mov_lunge_test_r || '',
        mov_ankle_sdt_l: initialData?.mov_ankle_sdt_l || '',
        mov_ankle_sdt_r: initialData?.mov_ankle_sdt_r || '',

        // FUERZA ESPECÍFICA
        fesp_quads_l: initialData?.fesp_quads_l || '',
        fesp_quads_r: initialData?.fesp_quads_r || '',
        fesp_isquios_l: initialData?.fesp_isquios_l || '',
        fesp_isquios_r: initialData?.fesp_isquios_r || '',
        fesp_ratio_hq_l: initialData?.fesp_ratio_hq_l || '',
        fesp_ratio_hq_r: initialData?.fesp_ratio_hq_r || '',
        fesp_soleo_l: initialData?.fesp_soleo_l || '',
        fesp_soleo_r: initialData?.fesp_soleo_r || '',
        fesp_add_45_l: initialData?.fesp_add_45_l || '',
        fesp_add_45_r: initialData?.fesp_add_45_r || '',
        fesp_abd_45_l: initialData?.fesp_abd_45_l || '',
        fesp_abd_45_r: initialData?.fesp_abd_45_r || '',
        fesp_ratio_add_abd_45_l: initialData?.fesp_ratio_add_abd_45_l || '',
        fesp_ratio_add_abd_45_r: initialData?.fesp_ratio_add_abd_45_r || '',
        fesp_add_sup_l: initialData?.fesp_add_sup_l || '',
        fesp_add_sup_r: initialData?.fesp_add_sup_r || '',
        fesp_abd_sup_l: initialData?.fesp_abd_sup_l || '',
        fesp_abd_sup_r: initialData?.fesp_abd_sup_r || '',
        fesp_ratio_add_abd_sup_l: initialData?.fesp_ratio_add_abd_sup_l || '',
        fesp_ratio_add_abd_sup_r: initialData?.fesp_ratio_add_abd_sup_r || '',
        fesp_hip_re_l: initialData?.fesp_hip_re_l || '',
        fesp_hip_re_r: initialData?.fesp_hip_re_r || '',
        fesp_hip_ri_l: initialData?.fesp_hip_ri_l || '',
        fesp_hip_ri_r: initialData?.fesp_hip_ri_r || '',
        fesp_ratio_re_ri_l: initialData?.fesp_ratio_re_ri_l || '',
        fesp_ratio_re_ri_r: initialData?.fesp_ratio_re_ri_r || '',
        fesp_hip_flex_90_l: initialData?.fesp_hip_flex_90_l || '',
        fesp_hip_flex_90_r: initialData?.fesp_hip_flex_90_r || '',
    })

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedPlayerId) {
            setErrorMsg('Selecciona un jugador')
            return
        }
        setLoading(true)
        setErrorMsg(null)

        try {
            if (!organizationId) throw new Error('No organization found')
            const payload = {
                player_id: selectedPlayerId,
                ...formData,
                organization_id: organizationId
            }

            let error;
            if (isEditing && initialData?.id) {
                const { error: updateError } = await supabase
                    .from('assessments')
                    .update(payload)
                    .eq('id', initialData.id)
                error = updateError
            } else {
                const { error: insertError } = await supabase
                    .from('assessments')
                    .insert(payload)
                error = insertError
            }

            if (error) throw error
            router.push('/assessments')
            router.refresh()
        } catch (error: any) {
            setErrorMsg(error.message)
        } finally {
            setLoading(false)
        }
    }

    const selectedPlayer = players.find(p => p.id === selectedPlayerId)

    return (
        <form onSubmit={handleSubmit} className="space-y-8 animate-fade-in p-4 md:p-0">
            {errorMsg && (
                <div className="bg-destructive/10 text-destructive p-4 rounded-xl border border-destructive/20 flex items-center gap-2">
                    <AlertCircle className="w-5 h-5" />
                    <span>{errorMsg}</span>
                </div>
            )}

            {/* SELECTION CARD */}
            <div className="bg-card p-6 rounded-[2rem] border border-border shadow-xl flex flex-col md:flex-row gap-6 items-center">
                <div className="w-full md:w-1/3">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 block">Seleccionar Jugador</label>
                    <select
                        value={selectedPlayerId}
                        onChange={(e) => setSelectedPlayerId(e.target.value)}
                        className="input w-full bg-muted border-border"
                        required
                    >
                        <option value="">-- Jugador --</option>
                        {players.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                </div>
                <div className="w-full md:w-1/3">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 block">Fecha Valoración</label>
                    <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                        <input
                            type="date"
                            value={formData.assessment_date}
                            onChange={(e) => setFormData({ ...formData, assessment_date: e.target.value })}
                            className="input w-full pl-10 bg-muted border-border"
                            required
                        />
                    </div>
                </div>
                {selectedPlayer && (
                    <div className="flex-1 flex items-center gap-4 p-4 bg-primary/5 rounded-2xl border border-primary/20">
                        <div className="w-12 h-12 rounded-full overflow-hidden bg-card border border-primary/20 relative">
                            {selectedPlayer.photo_url ? (
                                <Image src={selectedPlayer.photo_url} alt={selectedPlayer.name} fill className="object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-primary font-bold">
                                    {selectedPlayer.name[0]}
                                </div>
                            )}
                        </div>
                        <div>
                            <p className="text-xs text-primary/70 font-bold uppercase tracking-wider">#{selectedPlayer.number || '-'}</p>
                            <h3 className="text-lg font-black text-primary">{selectedPlayer.name}</h3>
                        </div>
                    </div>
                )}
            </div>

            {/* DASHBOARD GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

                {/* 1. PRUEBAS DE CAMPO */}
                <Card title="PRUEBAS DE CAMPO" color="bg-yellow-400">
                    <Row label="10m" unit="s" value={formData.field_10m} onChange={v => setFormData({ ...formData, field_10m: v })} />
                    <Row label="30m" unit="s" value={formData.field_30m} onChange={v => setFormData({ ...formData, field_30m: v })} />
                    <Row label="30:15 IFT (v. final)" unit="km/h" value={formData.field_30_15_ift_speed} onChange={v => setFormData({ ...formData, field_30_15_ift_speed: v })} color="bg-orange-400 text-white" />
                    <Row label="30:15 IFT (VO2 max)" unit="ml/kg/min" value={formData.field_30_15_ift_vo2max} onChange={v => setFormData({ ...formData, field_30_15_ift_vo2max: v })} color="bg-orange-400 text-white" />
                </Card>

                {/* 2. CMJump */}
                <Card title="CMJump" color="bg-green-500">
                    <Row label="Altura" unit="cm" value={formData.cmj_height} onChange={v => setFormData({ ...formData, cmj_height: v })} />
                    <Row label="Contraction time" unit="ms" value={formData.cmj_contraction_time} onChange={v => setFormData({ ...formData, cmj_contraction_time: v })} />
                    <Row label="RSI-mod" value={formData.cmj_rsi_mod} onChange={v => setFormData({ ...formData, cmj_rsi_mod: v })} />
                    <Row label="FT:CT" value={formData.cmj_ft_ct} onChange={v => setFormData({ ...formData, cmj_ft_ct: v })} />
                    <Row label="Ecc Peak velocity" unit="m/s" value={formData.cmj_ecc_peak_velocity} onChange={v => setFormData({ ...formData, cmj_ecc_peak_velocity: v })} />
                    <Row label="Ecc Peak Power / Kg" unit="W/kg" value={formData.cmj_ecc_peak_power_kg} onChange={v => setFormData({ ...formData, cmj_ecc_peak_power_kg: v })} />
                    <Row label="EDRFD /kg" value={formData.cmj_edrfd_kg} onChange={v => setFormData({ ...formData, cmj_edrfd_kg: v })} />
                    <Row label="Conc impulse 100 msec" value={formData.cmj_conc_impulse_100ms} onChange={v => setFormData({ ...formData, cmj_conc_impulse_100ms: v })} />
                    <Row label="Peak power" unit="W" value={formData.cmj_peak_power} onChange={v => setFormData({ ...formData, cmj_peak_power: v })} />
                </Card>

                {/* 3. FUERZA GENERAL */}
                <Card title="FUERZA GENERAL" color="bg-green-500">
                    <Row label="RM SQ (Kg/Kg peso)" value={formData.fgen_rm_sq} onChange={v => setFormData({ ...formData, fgen_rm_sq: v })} />
                    <Row label="RM BP (Kg/Kg peso)" value={formData.fgen_rm_bp} onChange={v => setFormData({ ...formData, fgen_rm_bp: v })} />
                    <Row label="RM PD (Kg/Kg peso)" value={formData.fgen_rm_pd} onChange={v => setFormData({ ...formData, fgen_rm_pd: v })} />
                    <BilateralRow
                        label="Hip Extensors"
                        left={formData.fgen_hip_extensors_l}
                        right={formData.fgen_hip_extensors_r}
                        onChangeL={v => setFormData({ ...formData, fgen_hip_extensors_l: v })}
                        onChangeR={v => setFormData({ ...formData, fgen_hip_extensors_r: v })}
                    />
                    <BilateralRow
                        label="Knee extensors"
                        left={formData.fgen_knee_extensors_l}
                        right={formData.fgen_knee_extensors_r}
                        onChangeL={v => setFormData({ ...formData, fgen_knee_extensors_l: v })}
                        onChangeR={v => setFormData({ ...formData, fgen_knee_extensors_r: v })}
                    />
                    <BilateralRow
                        label="Ankle extensors"
                        left={formData.fgen_ankle_extensors_l}
                        right={formData.fgen_ankle_extensors_r}
                        onChangeL={v => setFormData({ ...formData, fgen_ankle_extensors_l: v })}
                        onChangeR={v => setFormData({ ...formData, fgen_ankle_extensors_r: v })}
                    />
                </Card>

                {/* 4. ASPECTOS POSTURALES */}
                <Card title="ASPECTOS POSTURALES" color="bg-yellow-400">
                    <TextSelector label="Anterior glide" options={['SÍ', 'NO']} value={formData.post_anterior_glide} onChange={v => setFormData({ ...formData, post_anterior_glide: v })} />
                    <TextSelector label="Anteversión pélvica" options={['SÍ', 'NO']} value={formData.post_anteversion_pelvica} onChange={v => setFormData({ ...formData, post_anteversion_pelvica: v })} />
                    <TextSelector label="Retroversión pélvica" options={['SÍ', 'NO']} value={formData.post_retroversion_pelvica} onChange={v => setFormData({ ...formData, post_retroversion_pelvica: v })} />
                    <TextSelector label="Hiperextensión rodillas" options={['SÍ', 'NO']} value={formData.post_hiperextension_rodillas} onChange={v => setFormData({ ...formData, post_hiperextension_rodillas: v })} />
                    <TextSelector label="Hipercifosis torácica" options={['SÍ', 'NO']} value={formData.post_hipercifosis_toracica} onChange={v => setFormData({ ...formData, post_hipercifosis_toracica: v })} />
                    <TextSelector label="Alteración frontal" options={['SÍ', 'NO']} value={formData.post_alteracion_frontal} onChange={v => setFormData({ ...formData, post_alteracion_frontal: v })} />
                </Card>

                {/* 5. ASPECTOS CINEMÁTICOS */}
                <Card title="ASPECTOS CINEMÁTICOS" color="bg-orange-400">
                    <BilateralTextSelector
                        label="Lateral Swift SDT" options={['SÍ', 'NO']}
                        left={formData.cin_lat_swift_sdt_l} right={formData.cin_lat_swift_sdt_r}
                        onChangeL={(v: string) => setFormData({ ...formData, cin_lat_swift_sdt_l: v })}
                        onChangeR={(v: string) => setFormData({ ...formData, cin_lat_swift_sdt_r: v })}
                    />
                    <BilateralTextSelector
                        label="Drop pélvico SDT" options={['SÍ', 'NO']}
                        left={formData.cin_drop_pelvico_sdt_l} right={formData.cin_drop_pelvico_sdt_r}
                        onChangeL={(v: string) => setFormData({ ...formData, cin_drop_pelvico_sdt_l: v })}
                        onChangeR={(v: string) => setFormData({ ...formData, cin_drop_pelvico_sdt_r: v })}
                    />
                    <BilateralTextSelector
                        label="Valgo rodilla SDT" options={['SÍ', 'NO']}
                        left={formData.cin_valgo_rodilla_sdt_l} right={formData.cin_valgo_rodilla_sdt_r}
                        onChangeL={(v: string) => setFormData({ ...formData, cin_valgo_rodilla_sdt_l: v })}
                        onChangeR={(v: string) => setFormData({ ...formData, cin_valgo_rodilla_sdt_r: v })}
                    />
                    <BilateralRow
                        label="Knee flexión SDT"
                        left={formData.cin_knee_flexion_sdt_l} right={formData.cin_knee_flexion_sdt_r}
                        onChangeL={v => setFormData({ ...formData, cin_knee_flexion_sdt_l: v })}
                        onChangeR={v => setFormData({ ...formData, cin_knee_flexion_sdt_r: v })}
                    />
                    <BilateralRow
                        label="Knee flexión SQ"
                        left={formData.cin_knee_flexion_sq_l} right={formData.cin_knee_flexion_sq_r}
                        onChangeL={v => setFormData({ ...formData, cin_knee_flexion_sq_l: v })}
                        onChangeR={v => setFormData({ ...formData, cin_knee_flexion_sq_r: v })}
                    />
                    <Row label="Trunk inclination SQ" value={formData.cin_trunk_inclination_sq} onChange={v => setFormData({ ...formData, cin_trunk_inclination_sq: v })} color="bg-orange-400/20" />
                    <TextSelector label="Toe touch" options={['OK', 'KO']} value={formData.cin_toe_touch} onChange={v => setFormData({ ...formData, cin_toe_touch: v })} color="bg-green-400/20" />
                    <TextSelector label="Global extension" options={['OK', 'KO']} value={formData.cin_global_extension} onChange={v => setFormData({ ...formData, cin_global_extension: v })} color="bg-green-400/20" />
                    <TextSelector label="Asimetría side bend" options={['SÍ', 'NO']} value={formData.cin_asimetria_side_bend} onChange={v => setFormData({ ...formData, cin_asimetria_side_bend: v })} />
                    <BilateralTextSelector
                        label="Single leg stand" options={['OK', 'KO']}
                        left={formData.cin_single_leg_stand_l} right={formData.cin_single_leg_stand_r}
                        onChangeL={(v: string) => setFormData({ ...formData, cin_single_leg_stand_l: v })}
                        onChangeR={(v: string) => setFormData({ ...formData, cin_single_leg_stand_r: v })}
                    />
                </Card>

                {/* 6. CINEMÁTICA DEL SPRINT */}
                <Card title="CINEMÁTICA DEL SPRINT" color="bg-yellow-400">
                    <BilateralRow
                        label="Butt Kicking"
                        left={formData.sprint_butt_kicking_l} right={formData.sprint_butt_kicking_r}
                        onChangeL={v => setFormData({ ...formData, sprint_butt_kicking_l: v })}
                        onChangeR={v => setFormData({ ...formData, sprint_butt_kicking_r: v })}
                    />
                    <BilateralRow
                        label="Cadera recobro"
                        left={formData.sprint_cadera_recobro_l} right={formData.sprint_cadera_recobro_r}
                        onChangeL={v => setFormData({ ...formData, sprint_cadera_recobro_l: v })}
                        onChangeR={v => setFormData({ ...formData, sprint_cadera_recobro_r: v })}
                    />
                    <BilateralRow
                        label="Inclinación tronco"
                        left={formData.sprint_inclinacion_tronco_l} right={formData.sprint_inclinacion_tronco_r}
                        onChangeL={v => setFormData({ ...formData, sprint_inclinacion_tronco_l: v })}
                        onChangeR={v => setFormData({ ...formData, sprint_inclinacion_tronco_r: v })}
                    />
                    <BilateralRow
                        label="α tandem"
                        left={formData.sprint_alpha_tandem_l} right={formData.sprint_alpha_tandem_r}
                        onChangeL={v => setFormData({ ...formData, sprint_alpha_tandem_l: v })}
                        onChangeR={v => setFormData({ ...formData, sprint_alpha_tandem_r: v })}
                    />
                    <BilateralRow
                        label="Dist pie de apoyo"
                        left={formData.sprint_dist_pie_apoyo_l} right={formData.sprint_dist_pie_apoyo_r}
                        onChangeL={v => setFormData({ ...formData, sprint_dist_pie_apoyo_l: v })}
                        onChangeR={v => setFormData({ ...formData, sprint_dist_pie_apoyo_r: v })}
                    />
                    <BilateralRow
                        label="α knee support"
                        left={formData.sprint_alpha_knee_support_l} right={formData.sprint_alpha_knee_support_r}
                        onChangeL={v => setFormData({ ...formData, sprint_alpha_knee_support_l: v })}
                        onChangeR={v => setFormData({ ...formData, sprint_alpha_knee_support_r: v })}
                    />
                    <BilateralRow
                        label="α ankle support"
                        left={formData.sprint_alpha_ankle_support_l} right={formData.sprint_alpha_ankle_support_r}
                        onChangeL={v => setFormData({ ...formData, sprint_alpha_ankle_support_l: v })}
                        onChangeR={v => setFormData({ ...formData, sprint_alpha_ankle_support_r: v })}
                    />
                    <BilateralTextSelector
                        label="Talón si/no" options={['SÍ', 'NO']}
                        left={formData.sprint_talon_l} right={formData.sprint_talon_r}
                        onChangeL={(v: string) => setFormData({ ...formData, sprint_talon_l: v })}
                        onChangeR={(v: string) => setFormData({ ...formData, sprint_talon_r: v })}
                    />
                </Card>

                {/* 7. MOVILIDAD DE CADERAS */}
                <Card title="MOVILIDAD DE CADERAS" color="bg-red-500">
                    <BilateralRow label="Flexión" left={formData.hip_flexion_l} right={formData.hip_flexion_r} onChangeL={v => setFormData({ ...formData, hip_flexion_l: v })} onChangeR={v => setFormData({ ...formData, hip_flexion_r: v })} />
                    <BilateralRow label="RI 90" left={formData.hip_ri_90_l} right={formData.hip_ri_90_r} onChangeL={v => setFormData({ ...formData, hip_ri_90_l: v })} onChangeR={v => setFormData({ ...formData, hip_ri_90_r: v })} />
                    <BilateralRow label="RE 90" left={formData.hip_re_90_l} right={formData.hip_re_90_r} onChangeL={v => setFormData({ ...formData, hip_re_90_l: v })} onChangeR={v => setFormData({ ...formData, hip_re_90_r: v })} />
                    <BilateralRow label="RI Prono" left={formData.hip_ri_prono_l} right={formData.hip_ri_prono_r} onChangeL={v => setFormData({ ...formData, hip_ri_prono_l: v })} onChangeR={v => setFormData({ ...formData, hip_ri_prono_r: v })} />
                    <BilateralRow label="RE prono" left={formData.hip_re_prono_l} right={formData.hip_re_prono_r} onChangeL={v => setFormData({ ...formData, hip_re_prono_l: v })} onChangeR={v => setFormData({ ...formData, hip_re_prono_r: v })} />
                    <BilateralRow label="Total 90" left={formData.hip_total_90_l} right={formData.hip_total_90_r} onChangeL={v => setFormData({ ...formData, hip_total_90_l: v })} onChangeR={v => setFormData({ ...formData, hip_total_90_r: v })} />
                    <BilateralRow label="Total prono" left={formData.hip_total_prono_l} right={formData.hip_total_prono_r} onChangeL={v => setFormData({ ...formData, hip_total_prono_l: v })} onChangeR={v => setFormData({ ...formData, hip_total_prono_r: v })} />
                    <BilateralRow label="KFOT" left={formData.hip_kfot_l} right={formData.hip_kfot_r} onChangeL={v => setFormData({ ...formData, hip_kfot_l: v })} onChangeR={v => setFormData({ ...formData, hip_kfot_r: v })} />
                    <BilateralRow label="Aducción" left={formData.hip_aduccion_l} right={formData.hip_aduccion_r} onChangeL={v => setFormData({ ...formData, hip_aduccion_l: v })} onChangeR={v => setFormData({ ...formData, hip_aduccion_r: v })} />
                </Card>

                {/* 8. OTRAS MOVILIDADES */}
                <Card title="OTRAS MOVILIDADES" color="bg-yellow-400">
                    <BilateralRow label="AKE test (Jurdan)" left={formData.mov_ake_test_l} right={formData.mov_ake_test_r} onChangeL={v => setFormData({ ...formData, mov_ake_test_l: v })} onChangeR={v => setFormData({ ...formData, mov_ake_test_r: v })} />
                    <BilateralRow label="Hip Jurdan" left={formData.mov_hip_jurdan_l} right={formData.mov_hip_jurdan_r} onChangeL={v => setFormData({ ...formData, mov_hip_jurdan_l: v })} onChangeR={v => setFormData({ ...formData, mov_hip_jurdan_r: v })} />
                    <BilateralRow label="Knee Jurdan" left={formData.mov_knee_jurdan_l} right={formData.mov_knee_jurdan_r} onChangeL={v => setFormData({ ...formData, mov_knee_jurdan_l: v })} onChangeR={v => setFormData({ ...formData, mov_knee_jurdan_r: v })} />
                    <BilateralRow label="Ángulo Jurdan" left={formData.mov_angulo_jurdan_l} right={formData.mov_angulo_jurdan_r} onChangeL={v => setFormData({ ...formData, mov_angulo_jurdan_l: v })} onChangeR={v => setFormData({ ...formData, mov_angulo_jurdan_r: v })} />
                    <BilateralRow label="Lunge test" left={formData.mov_lunge_test_l} right={formData.mov_lunge_test_r} onChangeL={v => setFormData({ ...formData, mov_lunge_test_l: v })} onChangeR={v => setFormData({ ...formData, mov_lunge_test_r: v })} />
                    <BilateralRow label="Ankle SDT" left={formData.mov_ankle_sdt_l} right={formData.mov_ankle_sdt_r} onChangeL={v => setFormData({ ...formData, mov_ankle_sdt_l: v })} onChangeR={v => setFormData({ ...formData, mov_ankle_sdt_r: v })} />
                </Card>

                {/* 9. FUERZA ESPECÍFICA */}
                <Card title="FUERZA ESPECÍFICA" color="bg-yellow-400">
                    <BilateralRow label="Quads (N/kg peso)" left={formData.fesp_quads_l} right={formData.fesp_quads_r} onChangeL={v => setFormData({ ...formData, fesp_quads_l: v })} onChangeR={v => setFormData({ ...formData, fesp_quads_r: v })} />
                    <BilateralRow label="Isquios (N/kg peso)" left={formData.fesp_isquios_l} right={formData.fesp_isquios_r} onChangeL={v => setFormData({ ...formData, fesp_isquios_l: v })} onChangeR={v => setFormData({ ...formData, fesp_isquios_r: v })} />
                    <BilateralRow label="Ratio H:Q" left={formData.fesp_ratio_hq_l} right={formData.fesp_ratio_hq_r} onChangeL={v => setFormData({ ...formData, fesp_ratio_hq_l: v })} onChangeR={v => setFormData({ ...formData, fesp_ratio_hq_r: v })} />
                    <BilateralRow label="Sóleo (N/kg peso)" left={formData.fesp_soleo_l} right={formData.fesp_soleo_r} onChangeL={v => setFormData({ ...formData, fesp_soleo_l: v })} onChangeR={v => setFormData({ ...formData, fesp_soleo_r: v })} />
                    <BilateralRow label="Add 45 (N/kg peso)" left={formData.fesp_add_45_l} right={formData.fesp_add_45_r} onChangeL={v => setFormData({ ...formData, fesp_add_45_l: v })} onChangeR={v => setFormData({ ...formData, fesp_add_45_r: v })} />
                    <BilateralRow label="Abd 45 (N/kg peso)" left={formData.fesp_abd_45_l} right={formData.fesp_abd_45_r} onChangeL={v => setFormData({ ...formData, fesp_abd_45_l: v })} onChangeR={v => setFormData({ ...formData, fesp_abd_45_r: v })} />
                    <BilateralRow label="Ratio add:abd 45" left={formData.fesp_ratio_add_abd_45_l} right={formData.fesp_ratio_add_abd_45_r} onChangeL={v => setFormData({ ...formData, fesp_ratio_add_abd_45_l: v })} onChangeR={v => setFormData({ ...formData, fesp_ratio_add_abd_45_r: v })} />
                    <BilateralRow label="Add sup (N/kg peso)" left={formData.fesp_add_sup_l} right={formData.fesp_add_sup_r} onChangeL={v => setFormData({ ...formData, fesp_add_sup_l: v })} onChangeR={v => setFormData({ ...formData, fesp_add_sup_r: v })} />
                    <BilateralRow label="Abd sup (N/kg peso)" left={formData.fesp_abd_sup_l} right={formData.fesp_abd_sup_r} onChangeL={v => setFormData({ ...formData, fesp_abd_sup_l: v })} onChangeR={v => setFormData({ ...formData, fesp_abd_sup_r: v })} />
                    <BilateralRow label="Ratio add:abd sup" left={formData.fesp_ratio_add_abd_sup_l} right={formData.fesp_ratio_add_abd_sup_r} onChangeL={v => setFormData({ ...formData, fesp_ratio_add_abd_sup_l: v })} onChangeR={v => setFormData({ ...formData, fesp_ratio_add_abd_sup_r: v })} />
                    <BilateralRow label="Hip RE (N/kg peso)" left={formData.fesp_hip_re_l} right={formData.fesp_hip_re_r} onChangeL={v => setFormData({ ...formData, fesp_hip_re_l: v })} onChangeR={v => setFormData({ ...formData, fesp_hip_re_r: v })} />
                    <BilateralRow label="Hip RI (N/kg peso)" left={formData.fesp_hip_ri_l} right={formData.fesp_hip_ri_r} onChangeL={v => setFormData({ ...formData, fesp_hip_ri_l: v })} onChangeR={v => setFormData({ ...formData, fesp_hip_ri_r: v })} />
                    <BilateralRow label="Ratio RE:RI" left={formData.fesp_ratio_re_ri_l} right={formData.fesp_ratio_re_ri_r} onChangeL={v => setFormData({ ...formData, fesp_ratio_re_ri_l: v })} onChangeR={v => setFormData({ ...formData, fesp_ratio_re_ri_r: v })} />
                    <BilateralRow label="Hip flex 90 (N/kg)" left={formData.fesp_hip_flex_90_l} right={formData.fesp_hip_flex_90_r} onChangeL={v => setFormData({ ...formData, fesp_hip_flex_90_l: v })} onChangeR={v => setFormData({ ...formData, fesp_hip_flex_90_r: v })} />
                </Card>

            </div>

            {/* SUBMIT */}
            <div className="flex justify-end gap-4 mt-12 pb-12">
                <button
                    type="button"
                    onClick={() => router.back()}
                    className="px-8 py-3.5 rounded-2xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition-all"
                >
                    Cancelar
                </button>
                <button
                    type="submit"
                    disabled={loading}
                    className="bg-primary hover:bg-primary text-white px-10 py-3.5 rounded-2xl transition-all shadow-lg hover:shadow-xl hover:scale-105 font-bold flex items-center gap-2"
                >
                    {loading ? 'Guardando...' : (isEditing ? 'Guardar Cambios' : 'Guardar Valoración')}
                    <Save className="w-5 h-5" />
                </button>
            </div>
        </form>
    )
}

// --- Internal Helper Components ---

function Card({ title, color, children }: { title: string, color: string, children: React.ReactNode }) {
    return (
        <div className="bg-card rounded-[2rem] border border-border shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-border bg-muted/40">
                <h3 className="font-black text-foreground tracking-tight uppercase text-sm leading-none">{title}</h3>
                <div className={`w-10 h-6 ${color} rounded-lg border border-black/10`} />
            </div>
            <div className="p-4 space-y-2flex-1">
                {children}
            </div>
        </div>
    )
}

function Row({ label, unit, value, onChange, color = 'bg-emerald-400/20' }: { label: string, unit?: string, value: any, onChange: (v: string) => void, color?: string }) {
    return (
        <div className="flex items-center gap-2 group text-xs">
            <div className="flex-1 bg-muted/40 border border-border p-2 rounded-xl font-bold text-muted-foreground truncate">
                {label}
            </div>
            <div className={`w-28 relative overflow-hidden rounded-xl border border-border shadow-inner ${color}`}>
                <input
                    type="number"
                    step="any"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-full bg-transparent p-2 text-center font-black text-foreground focus:outline-none placeholder:text-muted-foreground/30"
                    placeholder="---"
                />
                {unit && <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[8px] text-muted-foreground font-bold pointer-events-none">{unit}</span>}
            </div>
        </div>
    )
}

function BilateralRow({ label, left, right, onChangeL, onChangeR }: { label: string, left: any, right: any, onChangeL: (v: string) => void, onChangeR: (v: string) => void }) {
    return (
        <div className="flex items-center gap-2 text-xs">
            <div className="flex-1 bg-muted/40 border border-border p-2 rounded-xl font-bold text-muted-foreground truncate">
                {label}
            </div>
            <div className="grid grid-cols-2 gap-1 w-28">
                <input
                    type="number" step="any" value={left} onChange={e => onChangeL(e.target.value)}
                    className="w-full bg-emerald-400/20 p-2 rounded-xl text-center font-black focus:outline-none border border-border"
                    placeholder="L"
                />
                <input
                    type="number" step="any" value={right} onChange={e => onChangeR(e.target.value)}
                    className="w-full bg-emerald-400/20 p-2 rounded-xl text-center font-black focus:outline-none border border-border"
                    placeholder="R"
                />
            </div>
        </div>
    )
}

function TextSelector({ label, options, value, onChange, color = 'bg-slate-100' }: { label: string, options: string[], value: string, onChange: (v: string) => void, color?: string }) {
    return (
        <div className="flex items-center gap-2 text-xs">
            <div className="flex-1 bg-slate-50 border border-slate-200/50 p-2 rounded-xl font-bold text-gray-600 truncate">
                {label}
            </div>
            <div className={`w-28 relative overflow-hidden rounded-xl border border-slate-200/50 shadow-inner ${color}`}>
                <select
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-full bg-transparent p-2 text-center font-black text-gray-900 focus:outline-none appearance-none cursor-pointer"
                >
                    <option value="">-</option>
                    {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
            </div>
        </div>
    )
}

function BilateralTextSelector({ label, options, left, right, onChangeL, onChangeR }: any) {
    return (
        <div className="flex items-center gap-2 text-xs">
            <div className="flex-1 bg-slate-50 border border-slate-200/50 p-2 rounded-xl font-bold text-gray-600 truncate">
                {label}
            </div>
            <div className="grid grid-cols-2 gap-1 w-28">
                <select
                    value={left} onChange={e => onChangeL(e.target.value)}
                    className={`w-full p-2 rounded-xl text-center font-black focus:outline-none border border-black/5 appearance-none cursor-pointer ${left === 'OK' || left === 'SÍ' ? 'bg-green-400 text-white' : left === 'KO' || left === 'NO' ? 'bg-red-500 text-white' : 'bg-slate-100'}`}
                >
                    <option value="">-</option>
                    {options.map((opt: string) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
                <select
                    value={right} onChange={e => onChangeR(e.target.value)}
                    className={`w-full p-2 rounded-xl text-center font-black focus:outline-none border border-black/5 appearance-none cursor-pointer ${right === 'OK' || right === 'SÍ' ? 'bg-green-400 text-white' : right === 'KO' || right === 'NO' ? 'bg-red-500 text-white' : 'bg-slate-100'}`}
                >
                    <option value="">-</option>
                    {options.map((opt: string) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
            </div>
        </div>
    )
}
