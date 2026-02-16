-- =====================================================
-- ENSURE LOGO_URL AND FIX PERMISSIONS
-- =====================================================

-- 1. Add logo_url if missing
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- 2. Add description if missing (good for SEO/identidad)
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS description TEXT;

-- 3. Ensure RLS allows the service role (it normally does, but let's be safe)
-- If there are restrictive policies, service role bypasses them, but we want to be sure.

-- 4. Re-grant search path permissions if needed
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO anon;
GRANT ALL ON TABLE public.organizations TO service_role;

-- 5. Fix the get_admin_organizations RPC to include logo_url
DROP FUNCTION IF EXISTS public.get_admin_organizations();

CREATE OR REPLACE FUNCTION public.get_admin_organizations()
RETURNS TABLE (
    id UUID,
    name TEXT,
    logo_url TEXT,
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
        o.logo_url,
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

GRANT EXECUTE ON FUNCTION public.get_admin_organizations TO authenticated;

NOTIFY pgrst, 'reload config';
