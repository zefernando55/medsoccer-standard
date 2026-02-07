-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Emergency Recovery & Final Policies
-- =====================================================
-- This migration restores critical access to profiles
-- and ensures all essential tables have organization scoping.
-- =====================================================

-- 1. Ensure RLS is enabled on critical metadata tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 2. Restore PROFILES Access (CRITICAL)
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile" ON public.profiles
FOR SELECT TO authenticated
USING (id = auth.uid());

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles
FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "Staff can view profiles in their organization" ON public.profiles;
CREATE POLICY "Staff can view profiles in their organization" ON public.profiles
FOR SELECT TO authenticated
USING (
    current_organization_id = public.user_organization_id()
);

-- 3. RE-APPLY ALL ORGANIZATION SCOPED POLICIES (Comprehensive list)

-- Players
DROP POLICY IF EXISTS "Users can view their organization players" ON public.players;
CREATE POLICY "Users can view their organization players" ON public.players
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization players" ON public.players;
CREATE POLICY "Users can insert their organization players" ON public.players
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization players" ON public.players;
CREATE POLICY "Users can update their organization players" ON public.players
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization players" ON public.players;
CREATE POLICY "Users can delete their organization players" ON public.players
FOR DELETE TO authenticated USING (organization_id = public.user_organization_id());

-- Staff
DROP POLICY IF EXISTS "Users can view their organization staff" ON public.staff;
CREATE POLICY "Users can view their organization staff" ON public.staff
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization staff" ON public.staff;
CREATE POLICY "Users can insert their organization staff" ON public.staff
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());

-- Injuries
DROP POLICY IF EXISTS "Users can view their organization injuries" ON public.injuries;
CREATE POLICY "Users can view their organization injuries" ON public.injuries
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

-- Treatments
DROP POLICY IF EXISTS "Users can view their organization treatments" ON public.treatments;
CREATE POLICY "Users can view their organization treatments" ON public.treatments
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

-- Sessions
DROP POLICY IF EXISTS "Users can view their organization sessions" ON public.sessions;
CREATE POLICY "Users can view their organization sessions" ON public.sessions
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization sessions" ON public.sessions;
CREATE POLICY "Users can insert their organization sessions" ON public.sessions
FOR INSERT TO authenticated WITH CHECK (organization_id = public.user_organization_id());

-- Club Settings
DROP POLICY IF EXISTS "Users can view their organization club settings" ON public.club_settings;
CREATE POLICY "Users can view their organization club settings" ON public.club_settings
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization club settings" ON public.club_settings;
CREATE POLICY "Users can update their organization club settings" ON public.club_settings
FOR UPDATE TO authenticated USING (organization_id = public.user_organization_id());

-- Methodology
DROP POLICY IF EXISTS "Users can view their organization methodology phases" ON public.methodology_phases;
CREATE POLICY "Users can view their organization methodology phases" ON public.methodology_phases
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can view their organization methodology exercises" ON public.methodology_exercise_types;
CREATE POLICY "Users can view their organization methodology exercises" ON public.methodology_exercise_types
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can view their organization methodology treatments" ON public.methodology_treatment_techniques;
CREATE POLICY "Users can view their organization methodology treatments" ON public.methodology_treatment_techniques
FOR SELECT TO authenticated USING (organization_id = public.user_organization_id());

-- Ensure ALL are manageable by their organization users with roles
-- (Simplified for now, as role-based logic is in components, but RLS protects the Org)
CREATE POLICY "Staff can manage organization methodology phases" ON public.methodology_phases
FOR ALL TO authenticated USING (organization_id = public.user_organization_id());

CREATE POLICY "Staff can manage organization methodology exercises" ON public.methodology_exercise_types
FOR ALL TO authenticated USING (organization_id = public.user_organization_id());

CREATE POLICY "Staff can manage organization methodology treatments" ON public.methodology_treatment_techniques
FOR ALL TO authenticated USING (organization_id = public.user_organization_id());
