-- Add organization_id to performance_test_results for multi-tenant support
ALTER TABLE public.performance_test_results ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_performance_test_results_org ON public.performance_test_results(organization_id);

-- Assign existing records to the default organization (or handle as needed)
-- Assuming the first organization is the default one for orphaned records
DO $$
DECLARE
    default_org_id UUID;
BEGIN
    SELECT id INTO default_org_id FROM public.organizations LIMIT 1;
    IF default_org_id IS NOT NULL THEN
        UPDATE public.performance_test_results SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;
END $$;

-- Enable RLS and add policy
ALTER TABLE public.performance_test_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their organization performance results" ON public.performance_test_results;
CREATE POLICY "Users can view their organization performance results" ON public.performance_test_results
    FOR ALL TO authenticated
    USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));
