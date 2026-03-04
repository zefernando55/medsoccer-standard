-- =====================================================
-- MULTI-TENANT SECURITY: FINAL REPAIR & HARDENING
-- =====================================================

-- This migration fixes remaining tables that were not correctly scoped
-- to the organization-level multi-tenancy rules.

-- 1. ADD organization_id TO TABLE IF MISSING
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'external_load' AND column_name = 'organization_id') THEN
        ALTER TABLE public.external_load ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
        
        -- Backfill organization_id from players table
        UPDATE public.external_load el
        SET organization_id = p.organization_id
        FROM public.players p
        WHERE el.player_id = p.id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'integrations_logs' AND column_name = 'organization_id') THEN
        ALTER TABLE public.integrations_logs ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
    END IF;
END $$;


-- 2. SECURE external_load
ALTER TABLE public.external_load ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read for authenticated users" ON public.external_load;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON public.external_load;
DROP POLICY IF EXISTS "Users can view their organization external load" ON public.external_load;

CREATE POLICY "Users can view their organization external load" ON public.external_load
FOR SELECT TO authenticated USING (
    organization_id = (SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid() LIMIT 1)
);

CREATE POLICY "Users can insert their organization external load" ON public.external_load
FOR INSERT TO authenticated WITH CHECK (
    organization_id = (SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid() LIMIT 1)
);

CREATE POLICY "Superadmin full access to external load" ON public.external_load
FOR ALL USING ( public.am_i_superadmin() );


-- 3. SECURE integrations_logs
ALTER TABLE public.integrations_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read for authenticated users" ON public.integrations_logs;
CREATE POLICY "Users can view their organization integration logs" ON public.integrations_logs
FOR SELECT TO authenticated USING (
    organization_id = (SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid() LIMIT 1)
);

CREATE POLICY "Superadmin full access to integration logs" ON public.integrations_logs
FOR ALL USING ( public.am_i_superadmin() );


-- 4. FIX SECURITY DEFINER FUNCTIONS MISSING SEARCH PATH (Manual fixes for most critical)
-- (The previous automated migration handles most, but we double check am_i_superadmin)
ALTER FUNCTION public.am_i_superadmin() SET search_path = public;
ALTER FUNCTION public.get_admin_organizations() SET search_path = public;
