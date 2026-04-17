-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Remaining RLS Policies
-- =====================================================
-- This migration adds RLS policies for tables not covered
-- in previous migrations
-- =====================================================

-- =====================================================

-- 0. ENSURE TABLES EXIST (Missing from previous migrations or wiped)

-- Daily Availability
CREATE TABLE IF NOT EXISTS public.daily_availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE,
    report_date DATE DEFAULT CURRENT_DATE,
    manual_status TEXT DEFAULT 'disponible',
    observations TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    organization_id UUID REFERENCES public.organizations(id),
    UNIQUE(report_date, player_id)
);
ALTER TABLE public.daily_availability ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Performance Test Results (Schema unknown, creating minimal)
CREATE TABLE IF NOT EXISTS public.performance_test_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.organizations(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.performance_test_results ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Body Composition (Ensure org_id)
CREATE TABLE IF NOT EXISTS public.body_composition (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.organizations(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.body_composition ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Medical Consultations
CREATE TABLE IF NOT EXISTS public.medical_consultations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.organizations(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.medical_consultations ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Methodology Tables
CREATE TABLE IF NOT EXISTS public.methodology_phases (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), organization_id UUID REFERENCES public.organizations(id));
ALTER TABLE public.methodology_phases ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

CREATE TABLE IF NOT EXISTS public.methodology_exercise_types (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), organization_id UUID REFERENCES public.organizations(id));
ALTER TABLE public.methodology_exercise_types ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

CREATE TABLE IF NOT EXISTS public.methodology_treatment_techniques (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), organization_id UUID REFERENCES public.organizations(id));
ALTER TABLE public.methodology_treatment_techniques ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- VALD Tests
CREATE TABLE IF NOT EXISTS public.vald_tests (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), organization_id UUID REFERENCES public.organizations(id));
ALTER TABLE public.vald_tests ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Integrations Config
CREATE TABLE IF NOT EXISTS public.integrations_config (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), organization_id UUID REFERENCES public.organizations(id));
ALTER TABLE public.integrations_config ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Player External Mapping
CREATE TABLE IF NOT EXISTS public.player_external_mapping (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), organization_id UUID REFERENCES public.organizations(id));
ALTER TABLE public.player_external_mapping ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Club Settings
CREATE TABLE IF NOT EXISTS public.club_settings (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), organization_id UUID REFERENCES public.organizations(id));
ALTER TABLE public.club_settings ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- ENABLE RLS
ALTER TABLE public.daily_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_test_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.body_composition ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.methodology_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.methodology_exercise_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.methodology_treatment_techniques ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vald_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrations_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_external_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_settings ENABLE ROW LEVEL SECURITY;


-- 1. DAILY_AVAILABILITY
DROP POLICY IF EXISTS "Users can view their organization daily availability" ON public.daily_availability;
CREATE POLICY "Users can view their organization daily availability" ON public.daily_availability
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization daily availability" ON public.daily_availability;
CREATE POLICY "Users can insert their organization daily availability" ON public.daily_availability
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization daily availability" ON public.daily_availability;
CREATE POLICY "Users can update their organization daily availability" ON public.daily_availability
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());

-- 2. PERFORMANCE_TEST_RESULTS
DROP POLICY IF EXISTS "Users can view their organization performance test results" ON public.performance_test_results;
CREATE POLICY "Users can view their organization performance test results" ON public.performance_test_results
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization performance test results" ON public.performance_test_results;
CREATE POLICY "Users can insert their organization performance test results" ON public.performance_test_results
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());

-- 3. BODY_COMPOSITION
DROP POLICY IF EXISTS "Users can view their organization body composition" ON public.body_composition;
CREATE POLICY "Users can view their organization body composition" ON public.body_composition
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization body composition" ON public.body_composition;
CREATE POLICY "Users can insert their organization body composition" ON public.body_composition
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());

-- 4. MEDICAL_CONSULTATIONS
DROP POLICY IF EXISTS "Users can view their organization medical consultations" ON public.medical_consultations;
CREATE POLICY "Users can view their organization medical consultations" ON public.medical_consultations
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization medical consultations" ON public.medical_consultations;
CREATE POLICY "Users can insert their organization medical consultations" ON public.medical_consultations
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());

-- 5. METHODOLOGY_PHASES
DROP POLICY IF EXISTS "Users can view their organization methodology phases" ON public.methodology_phases;
CREATE POLICY "Users can view their organization methodology phases" ON public.methodology_phases
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can manage their organization methodology phases" ON public.methodology_phases;
CREATE POLICY "Users can manage their organization methodology phases" ON public.methodology_phases
FOR ALL TO authenticated USING (organization_id = public.user_organization_id());

-- 6. METHODOLOGY_EXERCISE_TYPES
DROP POLICY IF EXISTS "Users can view their organization methodology exercise types" ON public.methodology_exercise_types;
CREATE POLICY "Users can view their organization methodology exercise types" ON public.methodology_exercise_types
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can manage their organization methodology exercise types" ON public.methodology_exercise_types;
CREATE POLICY "Users can manage their organization methodology exercise types" ON public.methodology_exercise_types
FOR ALL TO authenticated USING (organization_id = public.user_organization_id());

-- 7. METHODOLOGY_TREATMENT_TECHNIQUES
DROP POLICY IF EXISTS "Users can view their organization methodology treatment techniques" ON public.methodology_treatment_techniques;
CREATE POLICY "Users can view their organization methodology treatment techniques" ON public.methodology_treatment_techniques
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can manage their organization methodology treatment techniques" ON public.methodology_treatment_techniques;
CREATE POLICY "Users can manage their organization methodology treatment techniques" ON public.methodology_treatment_techniques
FOR ALL TO authenticated USING (organization_id = public.user_organization_id());

-- 8. VALD_TESTS
DROP POLICY IF EXISTS "Users can view their organization vald tests" ON public.vald_tests;
CREATE POLICY "Users can view their organization vald tests" ON public.vald_tests
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization vald tests" ON public.vald_tests;
CREATE POLICY "Users can insert their organization vald tests" ON public.vald_tests
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());

-- 9. INTEGRATIONS_CONFIG
DROP POLICY IF EXISTS "Users can view their organization integrations config" ON public.integrations_config;
CREATE POLICY "Users can view their organization integrations config" ON public.integrations_config
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can manage their organization integrations config" ON public.integrations_config;
CREATE POLICY "Users can manage their organization integrations config" ON public.integrations_config
FOR ALL TO authenticated USING (organization_id = public.user_organization_id());

-- 10. PLAYER_EXTERNAL_MAPPING
DROP POLICY IF EXISTS "Users can view their organization player external mapping" ON public.player_external_mapping;
CREATE POLICY "Users can view their organization player external mapping" ON public.player_external_mapping
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can manage their organization player external mapping" ON public.player_external_mapping;
CREATE POLICY "Users can manage their organization player external mapping" ON public.player_external_mapping
FOR ALL TO authenticated USING (organization_id = public.user_organization_id());

-- 11. CLUB_SETTINGS
DROP POLICY IF EXISTS "Users can view their organization club settings" ON public.club_settings;
CREATE POLICY "Users can view their organization club settings" ON public.club_settings
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization club settings" ON public.club_settings;
CREATE POLICY "Users can update their organization club settings" ON public.club_settings
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());
