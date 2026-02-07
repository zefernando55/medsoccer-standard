-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Create Organization RPC
-- =====================================================
-- This migration creates an atomic RPC to create an 
-- organization and its first owner member, bypassing
-- RLS issues during the creation flow.
-- =====================================================

CREATE OR REPLACE FUNCTION public.create_new_organization(p_name TEXT, p_slug TEXT)
RETURNS UUID AS $$
DECLARE
    v_org_id UUID;
BEGIN
    -- 1. Create the organization
    INSERT INTO public.organizations (name, slug)
    VALUES (p_name, p_slug)
    RETURNING id INTO v_org_id;

    -- 2. Add the current user as the owner
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (v_org_id, auth.uid(), 'owner');

    -- 3. Set the current organization for the user's profile
    UPDATE public.profiles 
    SET current_organization_id = v_org_id 
    WHERE id = auth.uid();

    RETURN v_org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
