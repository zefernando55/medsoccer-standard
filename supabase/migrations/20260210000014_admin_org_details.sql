-- =====================================================
-- ADMIN ORG DETAILS RPC
-- =====================================================
-- Allows admins to fetch details of ANY organization by ID
-- Bypasses standard RLS which limits users to their own org.
-- =====================================================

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
    -- Check permissions
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin') THEN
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
