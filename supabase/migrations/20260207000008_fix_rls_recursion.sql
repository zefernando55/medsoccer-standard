-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Fix RLS Recursion
-- =====================================================
-- This migration fixes the "infinite recursion" error
-- in the organization_members and organizations policies
-- =====================================================

-- 1. Helper function for membership check (SECURITY DEFINER bypasses RLS)
CREATE OR REPLACE FUNCTION public.is_org_member(p_org_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM public.organization_members 
    WHERE organization_id = p_org_id 
    AND user_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 2. Helper function for role check (SECURITY DEFINER bypasses RLS)
CREATE OR REPLACE FUNCTION public.has_org_role(p_org_id UUID, p_roles TEXT[])
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM public.organization_members 
    WHERE organization_id = p_org_id 
    AND user_id = auth.uid() 
    AND role = ANY(p_roles)
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 3. Update organizations policies
DROP POLICY IF EXISTS "Users can view their organizations" ON public.organizations;
CREATE POLICY "Users can view their organizations" ON public.organizations
FOR SELECT TO authenticated
USING (public.is_org_member(id));

DROP POLICY IF EXISTS "Owners can update their organizations" ON public.organizations;
CREATE POLICY "Owners can update their organizations" ON public.organizations
FOR UPDATE TO authenticated
USING (public.has_org_role(id, ARRAY['owner']));

DROP POLICY IF EXISTS "Owners can delete their organizations" ON public.organizations;
CREATE POLICY "Owners can delete their organizations" ON public.organizations
FOR DELETE TO authenticated
USING (public.has_org_role(id, ARRAY['owner']));

-- 4. Update organization_members policies
DROP POLICY IF EXISTS "Users can view organization members" ON public.organization_members;
CREATE POLICY "Users can view organization members" ON public.organization_members
FOR SELECT TO authenticated
USING (
    user_id = auth.uid()              -- Can see own memberships
    OR public.is_org_member(organization_id) -- Can see member list of their orgs
);

DROP POLICY IF EXISTS "Admins can add members" ON public.organization_members;
CREATE POLICY "Admins can add members" ON public.organization_members
FOR INSERT TO authenticated
WITH CHECK (
    public.has_org_role(organization_id, ARRAY['owner', 'admin'])
);

DROP POLICY IF EXISTS "Admins can update members" ON public.organization_members;
CREATE POLICY "Admins can update members" ON public.organization_members
FOR UPDATE TO authenticated
USING (
    public.has_org_role(organization_id, ARRAY['owner', 'admin'])
);

DROP POLICY IF EXISTS "Admins can remove members" ON public.organization_members;
CREATE POLICY "Admins can remove members" ON public.organization_members
FOR DELETE TO authenticated
USING (
    public.has_org_role(organization_id, ARRAY['owner', 'admin'])
);

-- 5. Special allowance for INITIAL ORGANIZATION CREATION
-- We need to allow authenticated users to INSERT an organization if they are creating it
-- Since we don't have a record yet, we can't check membership.
DROP POLICY IF EXISTS "Users can create organizations" ON public.organizations;
CREATE POLICY "Users can create organizations" ON public.organizations
FOR INSERT TO authenticated
WITH CHECK (true); -- Anyone can create an org (they'll need to add themselves as owner next)

-- 6. Special allowance for INITIAL MEMBERSHIP CREATION
-- When a user creates an organization, they must be able to add themselves as the first member (owner)
DROP POLICY IF EXISTS "Users can add themselves as owner during creation" ON public.organization_members;
CREATE POLICY "Users can add themselves as owner during creation" ON public.organization_members
FOR INSERT TO authenticated
WITH CHECK (
    user_id = auth.uid() -- Can always add yourself (logic should ensure it's for the new org)
    OR public.has_org_role(organization_id, ARRAY['owner', 'admin'])
);
