-- =====================================================
-- FINAL ACCESS FIX FOR ICLOUD USER
-- =====================================================

-- 1. Update the Gateway Function to include iCloud email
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
    
    -- Check Both Superadmin Emails
    IF v_email IN ('zefernando55@gmail.com', 'zefernando55@icloud.com') THEN
        RETURN TRUE;
    END IF;

    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    IF v_role IN ('superadmin', 'admin') THEN
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$;

-- 2. Update admin RPC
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
BEGIN
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    SELECT id INTO v_target_user_id FROM auth.users WHERE email = user_email;
    
    IF v_target_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'User not found');
    END IF;

    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (target_org_id, v_target_user_id, user_role::public.app_role)
    ON CONFLICT (organization_id, user_id)
    DO UPDATE SET role = EXCLUDED.role;

    RETURN jsonb_build_object('success', true, 'user_id', v_target_user_id);
END;
$$;

-- 3. Force Superadmin Profile for iCloud user
DO $$
DECLARE
    v_user_id UUID;
BEGIN
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'zefernando55@icloud.com';
    
    IF v_user_id IS NOT NULL THEN
        -- Link to first organization if not linked
        INSERT INTO public.profiles (id, email, full_name, role, current_organization_id)
        VALUES (
            v_user_id, 
            'zefernando55@icloud.com', 
            'Fernando Admin', 
            'superadmin',
            (SELECT id FROM public.organizations LIMIT 1)
        )
        ON CONFLICT (id) DO UPDATE SET 
            role = 'superadmin',
            current_organization_id = COALESCE(profiles.current_organization_id, EXCLUDED.current_organization_id);
    END IF;
END $$;

-- 4. Re-apply Global RLS to all major tables
DO $$
DECLARE
    tables text[] := ARRAY[
        'players', 'injuries', 'treatments', 'sessions', 'exercises', 
        'wellness_logs', 'rpe_logs', 'incidents', 'medical_assessments', 
        'nutrition_plans', 'organizations', 'profiles', 'staff', 
        'medical_consultations', 'nutrition_supplements', 'weekly_menus'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = t AND table_schema = 'public') THEN
            EXECUTE format('
                DROP POLICY IF EXISTS "Superadmin access %I" ON public.%I;
                CREATE POLICY "Superadmin access %I" ON public.%I
                FOR ALL
                USING ( public.am_i_superadmin() );
            ', t, t, t, t);
        END IF;
    END LOOP;
END $$;
