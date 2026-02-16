-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Global Policy Cleanup
-- =====================================================
-- This migration drops ALL known legacy policies to ensure
-- only organization-scoped policies remain active.
-- =====================================================

DO $$
DECLARE
    t text;
    p text;
BEGIN
    -- Loop through all tables in public schema and drop all policies
    FOR t, p IN 
        SELECT tablename, policyname 
        FROM pg_policies 
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', p, t);
    END LOOP;
END $$;

-- 0. SELF-HEALING: Ensure organization_id exists on all tables we are about to protect
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);
ALTER TABLE public.injuries ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);
ALTER TABLE public.wellness_logs ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);
ALTER TABLE public.club_settings ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- After dropping EVERYTHING, we MUST re-apply the multi-tenant policies
-- to ensure the system is not left wide open.

-- 1. PLAYERS
CREATE POLICY "Users can view their organization players" ON public.players
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can insert their organization players" ON public.players
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());
CREATE POLICY "Users can update their organization players" ON public.players
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can delete their organization players" ON public.players
FOR DELETE TO authenticated USING (organization_id = public.user_organization_id());

-- 2. STAFF
CREATE POLICY "Users can view their organization staff" ON public.staff
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can insert their organization staff" ON public.staff
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());
CREATE POLICY "Users can update their organization staff" ON public.staff
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can delete their organization staff" ON public.staff
FOR DELETE TO authenticated USING (organization_id = public.user_organization_id());

-- 3. INJURIES
CREATE POLICY "Users can view their organization injuries" ON public.injuries
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can insert their organization injuries" ON public.injuries
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());
CREATE POLICY "Users can update their organization injuries" ON public.injuries
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can delete their organization injuries" ON public.injuries
FOR DELETE TO authenticated USING (organization_id = public.user_organization_id());

-- 4. TREATMENTS
CREATE POLICY "Users can view their organization treatments" ON public.treatments
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can insert their organization treatments" ON public.treatments
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());
CREATE POLICY "Users can update their organization treatments" ON public.treatments
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can delete their organization treatments" ON public.treatments
FOR DELETE TO authenticated USING (organization_id = public.user_organization_id());

-- 5. SESSIONS
CREATE POLICY "Users can view their organization sessions" ON public.sessions
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can insert their organization sessions" ON public.sessions
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());
CREATE POLICY "Users can update their organization sessions" ON public.sessions
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can delete their organization sessions" ON public.sessions
FOR DELETE TO authenticated USING (organization_id = public.user_organization_id());

-- 6. WELLNESS_LOGS
CREATE POLICY "Users can view their organization wellness logs" ON public.wellness_logs
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can insert their organization wellness logs" ON public.wellness_logs
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());

-- 7. CLUB_SETTINGS
CREATE POLICY "Users can view their organization club settings" ON public.club_settings
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());
CREATE POLICY "Users can update their organization club settings" ON public.club_settings
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());

-- 8. ORGANIZATIONS
CREATE POLICY "Users can view their organizations" ON public.organizations
FOR SELECT TO authenticated USING (public.is_org_member(id));
CREATE POLICY "Users can create organizations" ON public.organizations
FOR INSERT TO authenticated WITH CHECK (true);

-- 9. ORGANIZATION_MEMBERS
CREATE POLICY "Users can view organization members" ON public.organization_members
FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_org_member(organization_id));
CREATE POLICY "Users can add themselves as owner during creation" ON public.organization_members
FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() OR public.has_org_role(organization_id, ARRAY['owner', 'admin']));

-- Ensure RLS is enabled on all tables
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.injuries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.treatments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wellness_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
