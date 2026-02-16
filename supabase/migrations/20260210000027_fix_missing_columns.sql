-- =====================================================
-- FIX MISSING COLUMNS & RESTORE RPCs
-- =====================================================
-- The root cause of the error was that 'organizations' table
-- was missing 'subscription_plan' and 'is_active' columns.
-- This script adds them and restores the functions.
-- =====================================================

-- 1. ADD MISSING COLUMNS (Safe: IF NOT EXISTS)
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS subscription_plan TEXT DEFAULT 'free',
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS max_users INTEGER DEFAULT 5,
ADD COLUMN IF NOT EXISTS primary_color TEXT DEFAULT '#4F46E5';

-- 2. RE-CREATE THE RPC FUNCTION (Now valid because columns exist)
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
    -- Security Check: Superadmin or fallback to admin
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

-- 3. RE-CREATE DETAIL RPC 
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
