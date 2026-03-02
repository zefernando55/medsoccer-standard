-- =====================================================
-- UPDATE ADMIN RPCS FOR PLAN COLUMN
-- =====================================================
-- Updates get_admin_organizations and get_org_details_admin
-- to return the new 'plan' column instead of the old 'subscription_plan'
-- =====================================================

-- 1. Update get_admin_organizations
DROP FUNCTION IF EXISTS public.get_admin_organizations();

CREATE OR REPLACE FUNCTION public.get_admin_organizations()
RETURNS TABLE (
    id UUID,
    name TEXT,
    logo_url TEXT,
    slug TEXT,
    plan TEXT,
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
        o.logo_url,
        o.slug,
        o.plan,
        o.is_active,
        o.created_at,
        (SELECT COUNT(*) FROM public.organization_members om WHERE om.organization_id = o.id) as user_count,
        (SELECT u.email::text FROM public.organization_members om JOIN auth.users u ON u.id = om.user_id WHERE om.organization_id = o.id AND om.role = 'owner' LIMIT 1) as owner_email
    FROM public.organizations o
    ORDER BY o.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_admin_organizations TO authenticated;

-- 2. Update get_org_details_admin
DROP FUNCTION IF EXISTS public.get_org_details_admin(UUID);

CREATE OR REPLACE FUNCTION public.get_org_details_admin(target_org_id UUID)
RETURNS TABLE (
    id UUID,
    name TEXT,
    slug TEXT,
    logo_url TEXT,
    plan TEXT,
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
        o.plan,
        o.is_active,
        o.created_at,
        o.max_users,
        o.primary_color
    FROM public.organizations o
    WHERE o.id = target_org_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_org_details_admin TO authenticated;

NOTIFY pgrst, 'reload config';
