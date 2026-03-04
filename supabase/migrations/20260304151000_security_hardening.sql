-- =====================================================
-- SECURITY FIX: DEPRECATED VIEWS & SECURITY HARDENING
-- =====================================================

-- 1. DROP THE INSECURE VIEW EXPOSING auth.users
-- This view was flagged by Supabase Security for potential data exposure.
-- Its functionality is already covered by the secure RPC 'get_admin_organizations()'.
DROP VIEW IF EXISTS public.admin_organizations_view;


-- 2. HARDEN SECURITY DEFINER FUNCTIONS
-- Adding 'SET search_path = public' to prevent search path hijacking.
-- Also using a more robust check for superadmins.

-- NOTE: We NO LONGER drop am_i_superadmin() because it has MANY dependencies in RLS policies.
-- CREATE OR REPLACE is safe here because it returns BOOLEAN and the signature is identical.


CREATE OR REPLACE FUNCTION public.am_i_superadmin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public -- Secure search path
AS $$
DECLARE
    v_email text;
    v_role text;
BEGIN
    -- Try to get email from JWT first (standard Supabase way)
    v_email := auth.jwt() ->> 'email';
    
    -- Fallback to auth.users if JWT doesn't have it (rare)
    IF v_email IS NULL THEN
        SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
    END IF;

    -- Check Known Superadmin Emails
    IF v_email IN ('zefernando55@gmail.com', 'zefernando55@icloud.com') THEN
        RETURN TRUE;
    END IF;

    -- Check Role from Profiles
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    IF v_role IN ('superadmin', 'admin') THEN
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$;


-- 3. UPDATE RPC get_admin_organizations WITH SECURITY BEST PRACTICES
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
SET search_path = public -- Secure search path
AS $$
BEGIN
    -- Centralized check using the hardened function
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


-- 4. REVOKE INSECURE ACCESS
-- Ensure PostgREST cannot access internal auth schemas through views if they existed.
-- (Already handled by dropping the view in step 1, but this ensures no permissions remain)
-- We remove the invalid WHERE clause.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_views WHERE viewname = 'admin_organizations_view' AND schemaname = 'public') THEN
        REVOKE ALL ON public.admin_organizations_view FROM anon, authenticated;
    END IF;
END $$;

