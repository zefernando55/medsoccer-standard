-- =====================================================
-- FIX: Multi-Tenant Switching and Organization Access
-- =====================================================
-- This migration fixes the RLS policies that were too
-- restrictive and prevented users from switching between
-- their organizations.
-- =====================================================

DO $$ 
DECLARE
    v_table text;
    v_pol text;
BEGIN
    -- 1. Drop the restrictive policies
    DROP POLICY IF EXISTS "org_read" ON public.organizations;
    DROP POLICY IF EXISTS "org_manage" ON public.organizations;
    DROP POLICY IF EXISTS "members_read" ON public.organization_members;

    -- 2. New Organization Policies
    -- A user can see ANY organization they are a member of
    CREATE POLICY "org_read_all_member" ON public.organizations
    FOR SELECT TO authenticated
    USING (
        id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid()
        )
    );

    -- Only the current organization can be updated (if user is admin/owner)
    CREATE POLICY "org_update_current" ON public.organizations
    FOR UPDATE TO authenticated
    USING (
        id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
        AND EXISTS (
            SELECT 1 FROM public.organization_members
            WHERE organization_id = public.organizations.id
            AND user_id = auth.uid()
            AND role IN ('owner', 'admin')
        )
    );

    -- 3. New Organization Members Policies
    -- A user can see their own memberships (critical for the selector)
    CREATE POLICY "members_read_own" ON public.organization_members
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

    -- A user can see all members of their CURRENT organization
    CREATE POLICY "members_read_current_org" ON public.organization_members
    FOR SELECT TO authenticated
    USING (organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()));

    -- 4. Sync Sidebar UI (Replacing blue-600 with primary)
    -- This is handled in the components previously but let's ensure the DB 
    -- reflects the intent if any metadata depends on it.
    
    RAISE NOTICE 'RLS policies updated to allow organization switching.';
END $$;
