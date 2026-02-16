CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- Assessments table for physical and technical performance tracking
CREATE TABLE IF NOT EXISTS assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE,
    assessment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- PRUEBAS DE CAMPO
    field_10m NUMERIC,
    field_30m NUMERIC,
    field_30_15_ift_speed NUMERIC,
    field_30_15_ift_vo2max NUMERIC,

    -- CMJump
    cmj_height NUMERIC,
    cmj_contraction_time NUMERIC,
    cmj_rsi_mod NUMERIC,
    cmj_ft_ct NUMERIC,
    cmj_ecc_peak_velocity NUMERIC,
    cmj_ecc_peak_power_kg NUMERIC,
    cmj_edrfd_kg NUMERIC,
    cmj_conc_impulse_100ms NUMERIC,
    cmj_peak_power NUMERIC,

    -- FUERZA GENERAL
    fgen_rm_sq NUMERIC,
    fgen_rm_bp NUMERIC,
    fgen_rm_pd NUMERIC,
    fgen_hip_extensors_l NUMERIC, fgen_hip_extensors_r NUMERIC,
    fgen_knee_extensors_l NUMERIC, fgen_knee_extensors_r NUMERIC,
    fgen_ankle_extensors_l NUMERIC, fgen_ankle_extensors_r NUMERIC,

    -- ASPECTOS POSTURALES (Valores: SÍ, NO)
    post_anterior_glide TEXT,
    post_anteversion_pelvica TEXT,
    post_retroversion_pelvica TEXT,
    post_hiperextension_rodillas TEXT,
    post_hipercifosis_toracica TEXT,
    post_alteracion_frontal TEXT,

    -- ASPECTOS CINEMÁTICOS
    cin_lat_swift_sdt_l TEXT, cin_lat_swift_sdt_r TEXT,
    cin_drop_pelvico_sdt_l TEXT, cin_drop_pelvico_sdt_r TEXT,
    cin_valgo_rodilla_sdt_l TEXT, cin_valgo_rodilla_sdt_r TEXT,
    cin_knee_flexion_sdt_l NUMERIC, cin_knee_flexion_sdt_r NUMERIC,
    cin_knee_flexion_sq_l NUMERIC, cin_knee_flexion_sq_r NUMERIC,
    cin_trunk_inclination_sq NUMERIC,
    cin_toe_touch TEXT, -- OK, KO
    cin_global_extension TEXT, -- OK, KO
    cin_asimetria_side_bend TEXT, -- SÍ, NO
    cin_single_leg_stand_l TEXT, cin_single_leg_stand_r TEXT, -- OK, KO

    -- CINEMÁTICA DEL SPRINT (L/R)
    sprint_butt_kicking_l NUMERIC, sprint_butt_kicking_r NUMERIC,
    sprint_cadera_recobro_l NUMERIC, sprint_cadera_recobro_r NUMERIC,
    sprint_inclinacion_tronco_l NUMERIC, sprint_inclinacion_tronco_r NUMERIC,
    sprint_alpha_tandem_l NUMERIC, sprint_alpha_tandem_r NUMERIC,
    sprint_dist_pie_apoyo_l NUMERIC, sprint_dist_pie_apoyo_r NUMERIC,
    sprint_alpha_knee_support_l NUMERIC, sprint_alpha_knee_support_r NUMERIC,
    sprint_alpha_ankle_support_l NUMERIC, sprint_alpha_ankle_support_r NUMERIC,
    sprint_talon_l TEXT, sprint_talon_r TEXT, -- SÍ, NO

    -- MOVILIDAD DE CADERAS (L/R)
    hip_flexion_l NUMERIC, hip_flexion_r NUMERIC,
    hip_ri_90_l NUMERIC, hip_ri_90_r NUMERIC,
    hip_re_90_l NUMERIC, hip_re_90_r NUMERIC,
    hip_ri_prono_l NUMERIC, hip_ri_prono_r NUMERIC,
    hip_re_prono_l NUMERIC, hip_re_prono_r NUMERIC,
    hip_total_90_l NUMERIC, hip_total_90_r NUMERIC,
    hip_total_prono_l NUMERIC, hip_total_prono_r NUMERIC,
    hip_kfot_l NUMERIC, hip_kfot_r NUMERIC,
    hip_aduccion_l NUMERIC, hip_aduccion_r NUMERIC,

    -- OTRAS MOVILIDADES (L/R)
    mov_ake_test_l NUMERIC, mov_ake_test_r NUMERIC,
    mov_hip_jurdan_l NUMERIC, mov_hip_jurdan_r NUMERIC,
    mov_knee_jurdan_l NUMERIC, mov_knee_jurdan_r NUMERIC,
    mov_angulo_jurdan_l NUMERIC, mov_angulo_jurdan_r NUMERIC,
    mov_lunge_test_l NUMERIC, mov_lunge_test_r NUMERIC,
    mov_ankle_sdt_l NUMERIC, mov_ankle_sdt_r NUMERIC,

    -- FUERZA ESPECÍFICA (L/R)
    fesp_quads_l NUMERIC, fesp_quads_r NUMERIC,
    fesp_isquios_l NUMERIC, fesp_isquios_r NUMERIC,
    fesp_ratio_hq_l NUMERIC, fesp_ratio_hq_r NUMERIC,
    fesp_soleo_l NUMERIC, fesp_soleo_r NUMERIC,
    fesp_add_45_l NUMERIC, fesp_add_45_r NUMERIC,
    fesp_abd_45_l NUMERIC, fesp_abd_45_r NUMERIC,
    fesp_ratio_add_abd_45_l NUMERIC, fesp_ratio_add_abd_45_r NUMERIC,
    fesp_add_sup_l NUMERIC, fesp_add_sup_r NUMERIC,
    fesp_abd_sup_l NUMERIC, fesp_abd_sup_r NUMERIC,
    fesp_ratio_add_abd_sup_l NUMERIC, fesp_ratio_add_abd_sup_r NUMERIC,
    fesp_hip_re_l NUMERIC, fesp_hip_re_r NUMERIC,
    fesp_hip_ri_l NUMERIC, fesp_hip_ri_r NUMERIC,
    fesp_ratio_re_ri_l NUMERIC, fesp_ratio_re_ri_r NUMERIC,
    fesp_hip_flex_90_l NUMERIC, fesp_hip_flex_90_r NUMERIC
);

-- Enable RLS
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Enable all for authenticated users" ON assessments
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);
