-- ============================================================
-- PARTIAL MOBILITY ASSESSMENTS
-- Similar to performance_test_types + performance_test_results
-- but for mobility tests
-- ============================================================

-- 1. Mobility Test Types (catalog of available tests)
CREATE TABLE IF NOT EXISTS mobility_test_types (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    preferred_mode TEXT DEFAULT 'unilateral' CHECK (preferred_mode IN ('unilateral', 'bilateral')),
    unit TEXT DEFAULT '°',
    organization_id UUID REFERENCES organizations(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(name, organization_id)
);

-- 2. Partial Mobility Assessment Results
CREATE TABLE IF NOT EXISTS mobility_partial_results (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    assessment_date DATE NOT NULL,
    test_type_name TEXT NOT NULL,
    is_unilateral BOOLEAN DEFAULT true,
    value_left REAL,
    value_right REAL,
    value_bilateral REAL,
    unit TEXT DEFAULT '°',
    notes TEXT,
    organization_id UUID REFERENCES organizations(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(player_id, assessment_date, test_type_name)
);

-- 3. RLS
ALTER TABLE mobility_test_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE mobility_partial_results ENABLE ROW LEVEL SECURITY;

-- Policies for mobility_test_types
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mobility_test_types_select' AND tablename = 'mobility_test_types') THEN
        CREATE POLICY "mobility_test_types_select" ON mobility_test_types FOR SELECT USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mobility_test_types_insert' AND tablename = 'mobility_test_types') THEN
        CREATE POLICY "mobility_test_types_insert" ON mobility_test_types FOR INSERT WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mobility_test_types_update' AND tablename = 'mobility_test_types') THEN
        CREATE POLICY "mobility_test_types_update" ON mobility_test_types FOR UPDATE USING (true);
    END IF;
END $$;

-- Policies for mobility_partial_results
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mobility_partial_results_select' AND tablename = 'mobility_partial_results') THEN
        CREATE POLICY "mobility_partial_results_select" ON mobility_partial_results FOR SELECT USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mobility_partial_results_insert' AND tablename = 'mobility_partial_results') THEN
        CREATE POLICY "mobility_partial_results_insert" ON mobility_partial_results FOR INSERT WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mobility_partial_results_update' AND tablename = 'mobility_partial_results') THEN
        CREATE POLICY "mobility_partial_results_update" ON mobility_partial_results FOR UPDATE USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mobility_partial_results_delete' AND tablename = 'mobility_partial_results') THEN
        CREATE POLICY "mobility_partial_results_delete" ON mobility_partial_results FOR DELETE USING (true);
    END IF;
END $$;

-- 4. Seed common mobility test types (global, org_id = null)
INSERT INTO mobility_test_types (name, preferred_mode, unit) VALUES
    ('Flexión de Cadera', 'unilateral', '°'),
    ('Rotación Interna Cadera 90°', 'unilateral', '°'),
    ('Rotación Externa Cadera 90°', 'unilateral', '°'),
    ('Rotación Interna Cadera Prono', 'unilateral', '°'),
    ('Rotación Externa Cadera Prono', 'unilateral', '°'),
    ('KFOT', 'unilateral', '°'),
    ('Aducción de Cadera', 'unilateral', '°'),
    ('AKE Test', 'unilateral', '°'),
    ('Lunge Test', 'unilateral', 'cm'),
    ('SDT Tobillo', 'unilateral', '°'),
    ('Jurdan Cadera', 'unilateral', '°'),
    ('Jurdan Rodilla', 'unilateral', '°'),
    ('Jurdan Ángulo', 'unilateral', '°'),
    ('Toe Touch', 'bilateral', 'OK/KO'),
    ('Extensión Global', 'bilateral', 'OK/KO'),
    ('Side Bend', 'unilateral', 'cm'),
    ('Thomas Test', 'unilateral', '°'),
    ('Ober Test', 'unilateral', '°'),
    ('SLR (Straight Leg Raise)', 'unilateral', '°'),
    ('Dorsiflexión Tobillo', 'unilateral', '°'),
    ('Extensión Torácica', 'bilateral', '°'),
    ('Rotación Torácica', 'unilateral', '°')
ON CONFLICT (name, organization_id) DO NOTHING;
