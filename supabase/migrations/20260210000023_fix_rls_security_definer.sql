-- =====================================================
-- FIX: SECURE SUPERADMIN CHECK & RLS
-- =====================================================

-- 1. Create the Gateway Function (SECURITY DEFINER)
-- This function runs with high privileges to check email/role safely.
CREATE OR REPLACE FUNCTION public.am_i_superadmin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER -- Critical: Runs as creator, allows reading auth.users
AS $$
DECLARE
    v_email text;
    v_role text;
BEGIN
    -- Get Email directly from auth (fastest)
    SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
    
    -- Check Email Bypass First
    IF v_email = 'zefernando55@gmail.com' THEN
        RETURN TRUE;
    END IF;

    -- Check Role from Profiles (if needed)
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    IF v_role IN ('superadmin', 'admin') THEN -- We allow 'admin' too for legacy compatibility
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$;

-- 2. Update RPCs to use this simple check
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
    -- Simple, centralized check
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

-- 3. REAPPLY GLOBAL RLS USING THE SECURE FUNCTION
-- This allows access to tables without successful query to auth.users failure
DO $$
DECLARE
    tables text[] := ARRAY[
        'players', 
        'injuries', 
        'treatments', 
        'sessions', 
        'exercises', 
        'wellness_logs', 
        'rpe_logs', 
        'incidents', 
        'medical_assessments', 
        'nutrition_plans',
        'organizations',
        'profiles'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = t AND table_schema = 'public') THEN
            EXECUTE format('
                DROP POLICY IF EXISTS "Superadmin access %I" ON public.%I;
                CREATE POLICY "Superadmin access %I" ON public.%I
                FOR ALL
                USING ( public.am_i_superadmin() ); -- Clean and Secure
            ', t, t, t, t);
        END IF;
    END LOOP;
END $$;
