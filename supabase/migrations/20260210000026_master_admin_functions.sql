-- =====================================================
-- MASTER SCRIPT: CREATE ALL ADMIN FUNCTIONS
-- =====================================================
-- This script (re)creates all the necessary RPC functions for the Super Admin panel.
-- It replaces any previous versions to ensure they match exactly what the frontend expects.
-- =====================================================

-- 1. Helper Security Function
CREATE OR REPLACE FUNCTION public.am_i_superadmin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_email text;
    v_role text;
BEGIN
    SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
    IF v_email = 'zefernando55@gmail.com' THEN RETURN TRUE; END IF;
    
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    IF v_role IN ('superadmin', 'admin') THEN RETURN TRUE; END IF;

    RETURN FALSE;
END;
$$;

-- 2. GET LIST OF ORGANIZATIONS (The one missing!)
DROP FUNCTION IF EXISTS public.get_admin_organizations();
CREATE OR REPLACE FUNCTION public.get_admin_organizations()
RETURNS TABLE (
    id UUID,
    name TEXT,
    slug TEXT,
    subscription_plan TEXT,
    is_active BOOLEAN,
    created_at TIMESTAMPTZ,
    user_count BIGINT,
    owner_email TEXT
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Security Check
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    RETURN QUERY
    SELECT 
        o.id,
        o.name,
        o.slug,
        o.subscription_plan,
        o.is_active,
        o.created_at,
        (SELECT COUNT(*) FROM public.organization_members om WHERE om.organization_id = o.id) as user_count,
        (SELECT u.email::text FROM public.organization_members om JOIN auth.users u ON u.id = om.user_id WHERE om.organization_id = o.id AND om.role = 'owner' LIMIT 1) as owner_email
    FROM public.organizations o
    ORDER BY o.created_at DESC;
END;
$$;

-- 3. GET ORGANIZATION DETAILS
DROP FUNCTION IF EXISTS public.get_org_details_admin(UUID);
CREATE OR REPLACE FUNCTION public.get_org_details_admin(target_org_id UUID)
RETURNS TABLE (
    id UUID,
    name TEXT,
    slug TEXT,
    logo_url TEXT,
    subscription_plan TEXT,
    is_active BOOLEAN,
    created_at TIMESTAMPTZ,
    max_users INTEGER,
    primary_color TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    RETURN QUERY
    SELECT 
        o.id,
        o.name,
        o.slug,
        o.logo_url,
        o.subscription_plan,
        o.is_active,
        o.created_at,
        o.max_users,
        o.primary_color
    FROM public.organizations o
    WHERE o.id = target_org_id;
END;
$$;

-- 4. ADD USER TO ORGANIZATION
DROP FUNCTION IF EXISTS public.admin_add_user_to_org(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.admin_add_user_to_org(
    target_org_id UUID,
    user_email TEXT,
    user_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
BEGIN
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    SELECT id INTO v_user_id FROM auth.users WHERE email = user_email;
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'User not found in Auth system');
    END IF;

    -- Update or Insert Membership ('owner' is safe fallback)
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (target_org_id, v_user_id, 'owner') 
    ON CONFLICT (organization_id, user_id) 
    DO UPDATE SET role = 'owner';

    RETURN jsonb_build_object('success', true, 'user_id', v_user_id);
END;
$$;

-- 5. GET MEMBERS
DROP FUNCTION IF EXISTS public.get_org_members_admin(UUID);
CREATE OR REPLACE FUNCTION public.get_org_members_admin(target_org_id UUID)
RETURNS TABLE (
    user_id UUID,
    email TEXT,
    role TEXT,
    full_name TEXT,
    joined_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    RETURN QUERY
    SELECT 
        om.user_id,
        u.email::text,
        om.role::text,
        p.full_name,
        om.created_at
    FROM public.organization_members om
    JOIN auth.users u ON u.id = om.user_id
    LEFT JOIN public.profiles p ON p.id = om.user_id
    WHERE om.organization_id = target_org_id
    ORDER BY om.created_at DESC;
END;
$$;

-- 6. GRANT EXECUTE PERMISSIONS (Crucial for API access)
GRANT EXECUTE ON FUNCTION public.am_i_superadmin TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_organizations TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_org_details_admin TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_add_user_to_org TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_org_members_admin TO authenticated;

-- 7. REFRESH SCHEMA CACHE
NOTIFY pgrst, 'reload config';
