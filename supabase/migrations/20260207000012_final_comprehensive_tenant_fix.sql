-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Final Comprehensive Fix
-- =====================================================
-- This script ensures all tables have organization_id,
-- migrates data, and applies clean RLS policies.
-- =====================================================

DO $$
DECLARE
    default_org_id UUID := '00000000-0000-0000-0000-000000000001';
    t text;
BEGIN
    -- 1. ADD organization_id TO MISSING TABLES
    
    -- Methodology
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'methodology_phases') THEN
        ALTER TABLE public.methodology_phases ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.methodology_phases SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'methodology_exercise_types') THEN
        ALTER TABLE public.methodology_exercise_types ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.methodology_exercise_types SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'methodology_treatment_techniques') THEN
        ALTER TABLE public.methodology_treatment_techniques ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.methodology_treatment_techniques SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    -- Performance & Body Comp
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'performance_test_results') THEN
        ALTER TABLE public.performance_test_results ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.performance_test_results SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'performance_test_types') THEN
        ALTER TABLE public.performance_test_types ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.performance_test_types SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'body_composition') THEN
        ALTER TABLE public.body_composition ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.body_composition SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    -- Daily Availability
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'daily_availability') THEN
        ALTER TABLE public.daily_availability ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.daily_availability SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    -- 2. RESET ALL POLICIES
    FOR t IN 
        SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    LOOP
        EXECUTE (
            SELECT string_agg('DROP POLICY IF EXISTS ' || quote_ident(policyname) || ' ON public.' || quote_ident(tablename), '; ')
            FROM pg_policies 
            WHERE schemaname = 'public' AND tablename = t
        );
    END LOOP;

    -- 3. APPLY CORE PROFILES POLICIES
    -- This is critical so the app can load
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles') THEN
        ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "Profiles self select" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
        CREATE POLICY "Profiles self update" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
        CREATE POLICY "Profiles org select" ON public.profiles FOR SELECT TO authenticated USING (current_organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
    END IF;

    -- 4. APPLY GLOBAL ORG SELECT POLICY TO ALL RELEVANT TABLES
    -- We'll do this one by one to be safe
    
    -- Players
    CREATE POLICY "Org Select Players" ON public.players FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
    
    -- Staff
    CREATE POLICY "Org Select Staff" ON public.staff FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
    
    -- Injuries
    CREATE POLICY "Org Select Injuries" ON public.injuries FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
    
    -- Treatments
    CREATE POLICY "Org Select Treatments" ON public.treatments FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
    
    -- Sessions
    CREATE POLICY "Org Select Sessions" ON public.sessions FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
    
    -- Wellness
    CREATE POLICY "Org Select Wellness" ON public.wellness_logs FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
    
    -- Club Settings
    CREATE POLICY "Org Select Club" ON public.club_settings FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));

    -- Methodology
    CREATE POLICY "Org Select Meth Phases" ON public.methodology_phases FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
    CREATE POLICY "Org Select Meth Exercises" ON public.methodology_exercise_types FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
    CREATE POLICY "Org Select Meth Techs" ON public.methodology_treatment_techniques FOR ALL TO authenticated USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));

    -- Organizations & Members (Using the helper functions previously created)
    CREATE POLICY "Org members select" ON public.organization_members FOR SELECT TO authenticated USING (user_id = auth.uid() OR organization_id IN (SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()));
    CREATE POLICY "Org select" ON public.organizations FOR SELECT TO authenticated USING (id IN (SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()));
    CREATE POLICY "Org insert" ON public.organizations FOR INSERT TO authenticated WITH CHECK (true);

    RAISE NOTICE 'Multi-tenant system restored successfully';
END $$;
