-- =====================================================
-- ADMIN CRUD FUNCTIONS: ORGANIZATIONS AND USERS
-- =====================================================
-- Enhances the Super Admin panel with full control over 
-- organizations and user roles.
-- =====================================================

-- 1. UPDATE ORGANIZATION
CREATE OR REPLACE FUNCTION public.admin_update_organization(
    target_org_id UUID,
    update_data JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Security Check
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    UPDATE public.organizations
    SET 
        name = COALESCE((update_data->>'name'), name),
        slug = COALESCE((update_data->>'slug'), slug),
        logo_url = (CASE WHEN update_data ? 'logo_url' THEN (update_data->>'logo_url') ELSE logo_url END),
        subscription_plan = COALESCE((update_data->>'subscription_plan'), subscription_plan),
        is_active = COALESCE((update_data->>'is_active')::boolean, is_active),
        max_users = COALESCE((update_data->>'max_users')::integer, max_users),
        primary_color = COALESCE((update_data->>'primary_color'), primary_color),
        updated_at = NOW()
    WHERE id = target_org_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- 2. DELETE ORGANIZATION (DANGEROUS!)
CREATE OR REPLACE FUNCTION public.admin_delete_organization(target_org_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    -- Delete organization (Cascades should handle members, etc if configured)
    DELETE FROM public.organizations WHERE id = target_org_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- 3. REMOVE USER FROM ORGANIZATION
CREATE OR REPLACE FUNCTION public.admin_remove_user_from_org(
    target_org_id UUID,
    target_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    DELETE FROM public.organization_members 
    WHERE organization_id = target_org_id AND user_id = target_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- 4. UPDATE USER ROLE IN ORGANIZATION
CREATE OR REPLACE FUNCTION public.admin_update_user_role(
    target_org_id UUID,
    target_user_id UUID,
    new_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    UPDATE public.organization_members
    SET role = new_role
    WHERE organization_id = target_org_id AND user_id = target_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- GRANT PERMISSIONS
GRANT EXECUTE ON FUNCTION public.admin_update_organization TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_organization TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_user_from_org TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user_role TO authenticated;

-- REFRESH
NOTIFY pgrst, 'reload config';
