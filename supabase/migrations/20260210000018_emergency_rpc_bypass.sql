-- =====================================================
-- EMERGENCY FIX: EXPLICIT EMAIL BYPASS IN RPCs
-- =====================================================
-- We add an explicit check for 'zefernando55@gmail.com' inside the RPCs
-- to ensure access even if role checks fail due to type/enum issues.
-- =====================================================

-- 1. get_admin_organizations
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
DECLARE
    v_uid UUID;
    v_email TEXT;
    v_role TEXT;
BEGIN
    v_uid := auth.uid();
    
    -- Get User Info
    SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
    SELECT role INTO v_role FROM public.profiles WHERE id = v_uid;

    -- Security Check: Allow specific email OR robust role check
    IF v_email != 'zefernando55@gmail.com' AND v_role NOT IN ('admin', 'superadmin') THEN
        RAISE EXCEPTION 'Access Denied: User % with role % is not authorized', v_email, v_role;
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

-- 2. get_org_details_admin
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
DECLARE
    v_uid UUID;
    v_email TEXT;
    v_role TEXT;
BEGIN
    v_uid := auth.uid();
    SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
    SELECT role INTO v_role FROM public.profiles WHERE id = v_uid;

    IF v_email != 'zefernando55@gmail.com' AND v_role NOT IN ('admin', 'superadmin') THEN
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

-- 3. admin_add_user_to_org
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
    v_target_user_id UUID;
    v_uid UUID;
    v_my_email TEXT;
    v_my_role TEXT;
BEGIN
    v_uid := auth.uid();
    SELECT email INTO v_my_email FROM auth.users WHERE id = v_uid;
    SELECT role INTO v_my_role FROM public.profiles WHERE id = v_uid;

    IF v_my_email != 'zefernando55@gmail.com' AND v_my_role NOT IN ('admin', 'superadmin') THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    SELECT id INTO v_target_user_id FROM auth.users WHERE email = user_email;
    
    IF v_target_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'User not found');
    END IF;

    -- Use explicit casting or handle if app_role enum exists
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (target_org_id, v_target_user_id, user_role::public.app_role)
    ON CONFLICT (organization_id, user_id)
    DO UPDATE SET role = EXCLUDED.role;

    RETURN jsonb_build_object('success', true, 'user_id', v_target_user_id);
EXCEPTION WHEN OTHERS THEN
    -- Fallback if casting fails (e.g. app_role doesn't match string)
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$;

-- 4. get_org_members_admin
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
DECLARE
    v_uid UUID;
    v_email TEXT;
    v_role TEXT;
BEGIN
    v_uid := auth.uid();
    SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
    SELECT role INTO v_role FROM public.profiles WHERE id = v_uid;

    IF v_email != 'zefernando55@gmail.com' AND v_role NOT IN ('admin', 'superadmin') THEN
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
