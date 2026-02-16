-- Add organization_id to assessment tables and modular tables
DO $$
DECLARE
    default_org_id UUID := '00000000-0000-0000-0000-000000000001';
    v_table_name text;
BEGIN
    -- 1. ADD Columns
    
    -- assessments (Unified)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'assessments') THEN
        ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.assessments SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    -- modular tables
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'field_tests') THEN
        ALTER TABLE public.field_tests ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.field_tests SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'strength_assessments') THEN
        ALTER TABLE public.strength_assessments ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.strength_assessments SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sprint_kinematics') THEN
        ALTER TABLE public.sprint_kinematics ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.sprint_kinematics SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'jump_tests') THEN
        ALTER TABLE public.jump_tests ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.jump_tests SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'mobility_assessments') THEN
        ALTER TABLE public.mobility_assessments ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.mobility_assessments SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    -- 2. ENABLE RLS & POLICIES
    
    -- Table list for batch policy creation
    FOR v_table_name IN 
        SELECT unnest(ARRAY['assessments', 'field_tests', 'strength_assessments', 'sprint_kinematics', 'jump_tests', 'mobility_assessments'])
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table_name);
        EXECUTE format('DROP POLICY IF EXISTS "Org Select %s" ON public.%I', v_table_name, v_table_name);
        EXECUTE format('CREATE POLICY "Org Select %s" ON public.%I FOR ALL TO authenticated USING (organization_id = (SELECT p.current_organization_id FROM public.profiles p WHERE p.id = auth.uid()))', v_table_name, v_table_name);
    END LOOP;

END $$;
