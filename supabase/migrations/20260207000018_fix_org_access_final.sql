-- =====================================================
-- FIX: Multi-Tenant Switching and Organization Access
-- =====================================================
-- This migration fixes the RLS policies that were too
-- restrictive and prevented users from switching between
-- their organizations.
-- =====================================================

DO $$ 
BEGIN
    -- 1. Drop the restrictive policies
    DROP POLICY IF EXISTS "org_read" ON public.organizations;
    DROP POLICY IF EXISTS "org_manage" ON public.organizations;
    DROP POLICY IF EXISTS "members_read" ON public.organization_members;
    DROP POLICY IF EXISTS "org_read_all_member" ON public.organizations;
    DROP POLICY IF EXISTS "org_update_current" ON public.organizations;
    DROP POLICY IF EXISTS "members_read_own" ON public.organization_members;
    DROP POLICY IF EXISTS "members_read_current_org" ON public.organization_members;

    -- 2. New Organization Policies
    -- A user can see ANY organization they are a member of
    CREATE POLICY "org_read_member" ON public.organizations
    FOR SELECT TO authenticated
    USING (
        id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid()
        )
    );

    -- Owners/Admins can update their current organization
    CREATE POLICY "org_update_admin" ON public.organizations
    FOR UPDATE TO authenticated
    USING (
        id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
        )
    );

    -- 3. New Organization Members Policies
    -- A user can see their own memberships
    -- AND see all members of any organization they belong to
    CREATE POLICY "members_read_own_orgs" ON public.organization_members
    FOR SELECT TO authenticated
    USING (
        organization_id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid()
        )
    );

    -- Allow users to join a new org (used by RPC or manual insert)
    CREATE POLICY "members_insert_self" ON public.organization_members
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

    RAISE NOTICE 'RLS policies updated to allow organization switching.';
END $$;
