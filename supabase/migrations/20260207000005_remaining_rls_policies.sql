-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Remaining RLS Policies
-- =====================================================
-- This migration adds RLS policies for tables not covered
-- in previous migrations
-- =====================================================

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
