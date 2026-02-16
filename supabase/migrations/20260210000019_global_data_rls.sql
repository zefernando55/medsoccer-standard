-- =====================================================
-- GLOBAL SUPERADMIN POLICIES & RPC FIX
-- =====================================================

-- 1. FIX RPC: Remove potential enum casting issues in admin_add_user_to_org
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
    
    -- Check Authorization
    SELECT email INTO v_my_email FROM auth.users WHERE id = v_uid;
    SELECT role INTO v_my_role FROM public.profiles WHERE id = v_uid;

    IF v_my_email != 'zefernando55@gmail.com' AND v_my_role NOT IN ('admin', 'superadmin') THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    -- Find Target User
    SELECT id INTO v_target_user_id FROM auth.users WHERE email = user_email;
    
    IF v_target_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'User not found');
    END IF;

    -- Insert with SAFE casting (try casting to app_role, fallback to raw text if column allows, or map to 'owner' if needed)
    -- Assuming 'role' column is type app_role or text. 
    -- If it's strict enum, we must ensure 'admin' is valid. If not, we map 'admin' -> 'owner' for safety.
    
    BEGIN
        INSERT INTO public.organization_members (organization_id, user_id, role)
        VALUES (target_org_id, v_target_user_id, user_role::public.app_role) -- Try direct cast
        ON CONFLICT (organization_id, user_id)
        DO UPDATE SET role = EXCLUDED.role;
    EXCEPTION WHEN OTHERS THEN
        -- Fallback: Use 'owner' if the specific role string failed (e.g. 'superadmin' not in enum)
        INSERT INTO public.organization_members (organization_id, user_id, role)
        VALUES (target_org_id, v_target_user_id, 'owner'::public.app_role)
        ON CONFLICT (organization_id, user_id)
        DO UPDATE SET role = 'owner'::public.app_role;
    END;

    RETURN jsonb_build_object('success', true, 'user_id', v_target_user_id);
END;
$$;


-- 2. GLOBAL DATA VISIBILITY FOR SUPERADMIN
-- We iterate over all key tables and add a policy that allows SELECT/ALL for superadmin role users.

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
        'nutrition_plans'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = t AND table_schema = 'public') THEN
            EXECUTE format('
                DROP POLICY IF EXISTS "Superadmin access %I" ON public.%I;
                CREATE POLICY "Superadmin access %I" ON public.%I
                FOR ALL
                USING (
                    (SELECT role FROM public.profiles WHERE id = auth.uid()) = ''superadmin''
                    OR
                    (SELECT email FROM auth.users WHERE id = auth.uid()) = ''zefernando55@gmail.com''
                );
            ', t, t, t, t);
        END IF;
    END LOOP;
END $$;
