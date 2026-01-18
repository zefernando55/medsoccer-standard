-- Update Body Composition Table to include all Excel fields
ALTER TABLE body_composition
ADD COLUMN IF NOT EXISTS race TEXT DEFAULT 'Caucásico',
ADD COLUMN IF NOT EXISTS ponderal_index NUMERIC,
ADD COLUMN IF NOT EXISTS kg_to_lose NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS mm_to_lose NUMERIC DEFAULT 0,

-- Skinfold measurements (3 each + mean)
ADD COLUMN IF NOT EXISTS skinfold_triceps_1 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_triceps_2 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_triceps_3 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_triceps_mean NUMERIC,

ADD COLUMN IF NOT EXISTS skinfold_subscapular_1 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_subscapular_2 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_subscapular_3 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_subscapular_mean NUMERIC,

ADD COLUMN IF NOT EXISTS skinfold_suprailiac_1 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_suprailiac_2 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_suprailiac_3 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_suprailiac_mean NUMERIC,

ADD COLUMN IF NOT EXISTS skinfold_abdominal_1 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_abdominal_2 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_abdominal_3 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_abdominal_mean NUMERIC,

ADD COLUMN IF NOT EXISTS skinfold_thigh_anterior_1 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_thigh_anterior_2 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_thigh_anterior_3 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_thigh_anterior_mean NUMERIC,

ADD COLUMN IF NOT EXISTS skinfold_medial_calf_1 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_medial_calf_2 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_medial_calf_3 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_medial_calf_mean NUMERIC,

ADD COLUMN IF NOT EXISTS skinfold_iliac_crest_1 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_iliac_crest_2 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_iliac_crest_3 NUMERIC,
ADD COLUMN IF NOT EXISTS skinfold_iliac_crest_mean NUMERIC,

-- Diameters
ADD COLUMN IF NOT EXISTS diam_humerus NUMERIC,
ADD COLUMN IF NOT EXISTS diam_wrist NUMERIC,
ADD COLUMN IF NOT EXISTS diam_femur NUMERIC,

-- Perimeters
ADD COLUMN IF NOT EXISTS perim_arm_relaxed NUMERIC,
ADD COLUMN IF NOT EXISTS perim_arm_flexed NUMERIC,
ADD COLUMN IF NOT EXISTS perim_calf NUMERIC,
ADD COLUMN IF NOT EXISTS perim_thigh_right NUMERIC,

-- Detailed results (Carter-Yuhasz)
ADD COLUMN IF NOT EXISTS carter_fat_kg NUMERIC,
ADD COLUMN IF NOT EXISTS carter_fat_percent NUMERIC,
ADD COLUMN IF NOT EXISTS carter_muscle_kg NUMERIC,
ADD COLUMN IF NOT EXISTS carter_muscle_percent NUMERIC,
ADD COLUMN IF NOT EXISTS carter_bone_kg NUMERIC,
ADD COLUMN IF NOT EXISTS carter_bone_percent NUMERIC,
ADD COLUMN IF NOT EXISTS carter_residual_kg NUMERIC,
ADD COLUMN IF NOT EXISTS carter_residual_percent NUMERIC,

-- Detailed results (Faulkner)
ADD COLUMN IF NOT EXISTS faulkner_fat_kg NUMERIC,
ADD COLUMN IF NOT EXISTS faulkner_fat_percent NUMERIC,
ADD COLUMN IF NOT EXISTS faulkner_muscle_kg NUMERIC,
ADD COLUMN IF NOT EXISTS faulkner_muscle_percent NUMERIC,
ADD COLUMN IF NOT EXISTS faulkner_bone_kg NUMERIC,
ADD COLUMN IF NOT EXISTS faulkner_bone_percent NUMERIC,
ADD COLUMN IF NOT EXISTS faulkner_residual_kg NUMERIC,
ADD COLUMN IF NOT EXISTS faulkner_residual_percent NUMERIC,

-- Other calculations
ADD COLUMN IF NOT EXISTS lee_muscle_kg NUMERIC;
