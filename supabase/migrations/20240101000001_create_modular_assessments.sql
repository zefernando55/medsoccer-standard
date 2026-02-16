-- Modular Assessments System
-- Separate tables for each assessment type

-- ============================================
-- 1. FIELD TESTS (Pruebas de Campo)
-- ============================================
CREATE TABLE IF NOT EXISTS field_tests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
    assessment_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Velocidad (Speed)
    sprint_10m NUMERIC,              -- Tiempo en 10 metros (s)
    sprint_20m NUMERIC,              -- Tiempo en 20 metros (s)
    sprint_30m NUMERIC,              -- Tiempo en 30 metros (s)
    
    -- Resistencia (Endurance)
    yo_yo_ir1_distance NUMERIC,      -- Distancia Yo-Yo IR1 (m)
    yo_yo_ir2_distance NUMERIC,      -- Distancia Yo-Yo IR2 (m)
    ift_30_15_speed NUMERIC,         -- Velocidad final 30-15 IFT (km/h)
    ift_30_15_vo2max NUMERIC,        -- VO2max estimado (ml/kg/min)
    
    -- RSA (Repeated Sprint Ability)
    rsa_best_time NUMERIC,           -- Mejor tiempo (s)
    rsa_worst_time NUMERIC,          -- Peor tiempo (s)
    rsa_mean_time NUMERIC,           -- Tiempo medio (s)
    rsa_fatigue_index NUMERIC,       -- Índice de fatiga (%)
    
    -- COD (Change of Direction)
    cod_505_left NUMERIC,            -- 505 Test izquierda (s)
    cod_505_right NUMERIC,           -- 505 Test derecha (s)
    cod_illinois NUMERIC,            -- Illinois Test (s)
    
    notes TEXT,
    
    UNIQUE(player_id, assessment_date)
);

-- ============================================
-- 2. STRENGTH ASSESSMENTS (Fuerza General)
-- ============================================
CREATE TABLE IF NOT EXISTS strength_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
    assessment_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- 1RM (Repetición Máxima)
    squat_1rm NUMERIC,               -- Sentadilla (kg)
    bench_press_1rm NUMERIC,         -- Press Banca (kg)
    deadlift_1rm NUMERIC,            -- Peso Muerto (kg)
    
    -- Fuerza Isométrica (Newtons)
    hip_ext_left NUMERIC,            -- Extensores cadera izq
    hip_ext_right NUMERIC,           -- Extensores cadera der
    knee_ext_left NUMERIC,           -- Extensores rodilla izq
    knee_ext_right NUMERIC,          -- Extensores rodilla der
    ankle_ext_left NUMERIC,          -- Extensores tobillo izq
    ankle_ext_right NUMERIC,         -- Extensores tobillo der
    
    -- Ratios y Asimetrías
    bilateral_asymmetry NUMERIC,     -- Asimetría bilateral (%)
    
    notes TEXT,
    
    UNIQUE(player_id, assessment_date)
);

-- ============================================
-- 3. SPRINT KINEMATICS (Cinemática de Sprint)
-- ============================================
CREATE TABLE IF NOT EXISTS sprint_kinematics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
    assessment_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Parámetros Izquierda
    butt_kicking_left NUMERIC,
    hip_recovery_left NUMERIC,
    trunk_inclination_left NUMERIC,
    alpha_tandem_left NUMERIC,
    foot_distance_left NUMERIC,
    alpha_knee_support_left NUMERIC,
    alpha_ankle_support_left NUMERIC,
    heel_strike_left TEXT,           -- SÍ/NO
    
    -- Parámetros Derecha
    butt_kicking_right NUMERIC,
    hip_recovery_right NUMERIC,
    trunk_inclination_right NUMERIC,
    alpha_tandem_right NUMERIC,
    foot_distance_right NUMERIC,
    alpha_knee_support_right NUMERIC,
    alpha_ankle_support_right NUMERIC,
    heel_strike_right TEXT,          -- SÍ/NO
    
    notes TEXT,
    
    UNIQUE(player_id, assessment_date)
);

-- ============================================
-- 4. JUMP TESTS (Pruebas de Salto)
-- ============================================
CREATE TABLE IF NOT EXISTS jump_tests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
    assessment_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- CMJ (Counter Movement Jump)
    cmj_height NUMERIC,              -- Altura (cm)
    cmj_peak_power NUMERIC,          -- Potencia pico (W)
    cmj_peak_power_kg NUMERIC,       -- Potencia pico relativa (W/kg)
    cmj_rsi_mod NUMERIC,             -- RSI modificado
    cmj_contraction_time NUMERIC,    -- Tiempo contracción (ms)
    cmj_ft_ct_ratio NUMERIC,         -- Ratio FT/CT
    cmj_ecc_peak_velocity NUMERIC,   -- Velocidad pico excéntrica
    cmj_ecc_peak_power_kg NUMERIC,   -- Potencia pico excéntrica (W/kg)
    
    -- SJ (Squat Jump)
    sj_height NUMERIC,
    sj_peak_power NUMERIC,
    sj_peak_power_kg NUMERIC,
    
    -- DJ (Drop Jump)
    dj_height NUMERIC,
    dj_contact_time NUMERIC,
    dj_rsi NUMERIC,                  -- Reactive Strength Index
    
    notes TEXT,
    
    UNIQUE(player_id, assessment_date)
);

-- ============================================
-- 5. MOBILITY ASSESSMENTS (Movilidad)
-- ============================================
CREATE TABLE IF NOT EXISTS mobility_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
    assessment_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Cadera
    hip_flexion_left NUMERIC,
    hip_flexion_right NUMERIC,
    hip_ri_90_left NUMERIC,          -- Rotación interna 90°
    hip_ri_90_right NUMERIC,
    hip_re_90_left NUMERIC,          -- Rotación externa 90°
    hip_re_90_right NUMERIC,
    hip_total_90_left NUMERIC,       -- ROM total 90°
    hip_total_90_right NUMERIC,
    hip_ri_prono_left NUMERIC,       -- Rotación interna prono
    hip_ri_prono_right NUMERIC,
    hip_re_prono_left NUMERIC,       -- Rotación externa prono
    hip_re_prono_right NUMERIC,
    hip_total_prono_left NUMERIC,
    hip_total_prono_right NUMERIC,
    
    -- Tobillo
    ankle_dorsiflexion_left NUMERIC,
    ankle_dorsiflexion_right NUMERIC,
    lunge_test_left NUMERIC,
    lunge_test_right NUMERIC,
    
    -- Isquiotibiales
    ake_test_left NUMERIC,           -- Active Knee Extension
    ake_test_right NUMERIC,
    
    -- Global
    sit_and_reach NUMERIC,           -- cm
    toe_touch TEXT,                  -- OK/KO
    global_extension TEXT,           -- OK/KO
    
    notes TEXT,
    
    UNIQUE(player_id, assessment_date)
);

-- ============================================
-- 6. BODY COMPOSITION (Composición Corporal)
-- ============================================
CREATE TABLE IF NOT EXISTS body_composition (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
    assessment_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    weight NUMERIC,                  -- Peso (kg)
    height NUMERIC,                  -- Altura (cm)
    bmi NUMERIC,                     -- IMC
    body_fat_percentage NUMERIC,     -- % Grasa corporal
    muscle_mass NUMERIC,             -- Masa muscular (kg)
    bone_mass NUMERIC,               -- Masa ósea (kg)
    water_percentage NUMERIC,        -- % Agua
    
    -- Pliegues cutáneos (mm)
    skinfold_triceps NUMERIC,
    skinfold_subscapular NUMERIC,
    skinfold_suprailiac NUMERIC,
    skinfold_abdominal NUMERIC,
    skinfold_thigh NUMERIC,
    skinfold_sum NUMERIC,            -- Suma de pliegues
    
    notes TEXT,
    
    UNIQUE(player_id, assessment_date)
);

-- ============================================
-- 7. ASSESSMENT ALERTS (Sistema de Alertas)
-- ============================================
CREATE TABLE IF NOT EXISTS assessment_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
    assessment_type TEXT NOT NULL,   -- 'field_test', 'strength', 'sprint', 'jump', 'mobility', 'body_composition'
    parameter TEXT NOT NULL,         -- Parámetro específico
    alert_type TEXT NOT NULL,        -- 'significant_drop', 'improvement', 'asymmetry', 'threshold'
    severity TEXT NOT NULL,          -- 'low', 'medium', 'high'
    message TEXT NOT NULL,
    previous_value NUMERIC,
    current_value NUMERIC,
    percentage_change NUMERIC,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    resolved BOOLEAN DEFAULT FALSE,
    resolved_at TIMESTAMPTZ,
    resolved_by UUID REFERENCES profiles(id)
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_field_tests_player ON field_tests(player_id);
CREATE INDEX IF NOT EXISTS idx_field_tests_date ON field_tests(assessment_date);

CREATE INDEX IF NOT EXISTS idx_strength_player ON strength_assessments(player_id);
CREATE INDEX IF NOT EXISTS idx_strength_date ON strength_assessments(assessment_date);

CREATE INDEX IF NOT EXISTS idx_sprint_player ON sprint_kinematics(player_id);
CREATE INDEX IF NOT EXISTS idx_sprint_date ON sprint_kinematics(assessment_date);

CREATE INDEX IF NOT EXISTS idx_jump_player ON jump_tests(player_id);
CREATE INDEX IF NOT EXISTS idx_jump_date ON jump_tests(assessment_date);

CREATE INDEX IF NOT EXISTS idx_mobility_player ON mobility_assessments(player_id);
CREATE INDEX IF NOT EXISTS idx_mobility_date ON mobility_assessments(assessment_date);

CREATE INDEX IF NOT EXISTS idx_body_comp_player ON body_composition(player_id);
CREATE INDEX IF NOT EXISTS idx_body_comp_date ON body_composition(assessment_date);

CREATE INDEX IF NOT EXISTS idx_alerts_player ON assessment_alerts(player_id);
CREATE INDEX IF NOT EXISTS idx_alerts_resolved ON assessment_alerts(resolved);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE field_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE strength_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE sprint_kinematics ENABLE ROW LEVEL SECURITY;
ALTER TABLE jump_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE mobility_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE body_composition ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_alerts ENABLE ROW LEVEL SECURITY;

-- Policies for all tables
-- Use a safer way to create policies for idempotency
DO $$
BEGIN
    DROP POLICY IF EXISTS "Enable all for authenticated users" ON field_tests;
    CREATE POLICY "Enable all for authenticated users" ON field_tests FOR ALL TO authenticated USING (true) WITH CHECK (true);
    
    DROP POLICY IF EXISTS "Enable all for authenticated users" ON strength_assessments;
    CREATE POLICY "Enable all for authenticated users" ON strength_assessments FOR ALL TO authenticated USING (true) WITH CHECK (true);
    
    DROP POLICY IF EXISTS "Enable all for authenticated users" ON sprint_kinematics;
    CREATE POLICY "Enable all for authenticated users" ON sprint_kinematics FOR ALL TO authenticated USING (true) WITH CHECK (true);
    
    DROP POLICY IF EXISTS "Enable all for authenticated users" ON jump_tests;
    CREATE POLICY "Enable all for authenticated users" ON jump_tests FOR ALL TO authenticated USING (true) WITH CHECK (true);
    
    DROP POLICY IF EXISTS "Enable all for authenticated users" ON mobility_assessments;
    CREATE POLICY "Enable all for authenticated users" ON mobility_assessments FOR ALL TO authenticated USING (true) WITH CHECK (true);
    
    DROP POLICY IF EXISTS "Enable all for authenticated users" ON body_composition;
    CREATE POLICY "Enable all for authenticated users" ON body_composition FOR ALL TO authenticated USING (true) WITH CHECK (true);
    
    DROP POLICY IF EXISTS "Enable all for authenticated users" ON assessment_alerts;
    CREATE POLICY "Enable all for authenticated users" ON assessment_alerts FOR ALL TO authenticated USING (true) WITH CHECK (true);
END $$;

-- ============================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_field_tests_updated_at ON field_tests;
DROP TRIGGER IF EXISTS update_field_tests_updated_at ON field_tests; CREATE TRIGGER update_field_tests_updated_at BEFORE UPDATE ON field_tests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_strength_assessments_updated_at ON strength_assessments;
DROP TRIGGER IF EXISTS update_strength_assessments_updated_at ON strength_assessments; CREATE TRIGGER update_strength_assessments_updated_at BEFORE UPDATE ON strength_assessments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sprint_kinematics_updated_at ON sprint_kinematics;
DROP TRIGGER IF EXISTS update_sprint_kinematics_updated_at ON sprint_kinematics; CREATE TRIGGER update_sprint_kinematics_updated_at BEFORE UPDATE ON sprint_kinematics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_jump_tests_updated_at ON jump_tests;
DROP TRIGGER IF EXISTS update_jump_tests_updated_at ON jump_tests; CREATE TRIGGER update_jump_tests_updated_at BEFORE UPDATE ON jump_tests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_mobility_assessments_updated_at ON mobility_assessments;
DROP TRIGGER IF EXISTS update_mobility_assessments_updated_at ON mobility_assessments; CREATE TRIGGER update_mobility_assessments_updated_at BEFORE UPDATE ON mobility_assessments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_body_composition_updated_at ON body_composition;
DROP TRIGGER IF EXISTS update_body_composition_updated_at ON body_composition; CREATE TRIGGER update_body_composition_updated_at BEFORE UPDATE ON body_composition
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
