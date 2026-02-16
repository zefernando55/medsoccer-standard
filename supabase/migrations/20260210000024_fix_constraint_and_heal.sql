-- =====================================================
-- FINAL FIX: UPDATE CONSTRAINTS & GRANT SUPERADMIN
-- =====================================================

-- 1. DROP the old restrictive constraint
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

-- 2. ADD the new constraint including 'superadmin'
-- We include 'owner' just in case legacy data exists, but 'superadmin' is the key new one.
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check 
    CHECK (role IN ('superadmin', 'admin', 'medico', 'fisio', 'readaptador', 'jugador', 'nutricionista', 'owner'));

-- 3. APPLY THE HEALER LOGIC (Now it will succeed)
DO $$
DECLARE
    v_email TEXT := 'zefernando55@gmail.com';
    v_user_id UUID;
    v_org_id UUID;
BEGIN
    -- Find User
    SELECT id INTO v_user_id FROM auth.users WHERE LOWER(email) = LOWER(v_email);

    IF v_user_id IS NOT NULL THEN
        -- Insert/Update Profile with 'superadmin' (Now Allowed!)
        INSERT INTO public.profiles (id, email, full_name, role)
        VALUES (v_user_id, v_email, 'Super Admin', 'superadmin')
        ON CONFLICT (id) DO UPDATE 
        SET role = 'superadmin', email = v_email;

        -- Update Auth Metadata
        UPDATE auth.users
        SET raw_user_meta_data = 
            COALESCE(raw_user_meta_data, '{}'::jsonb) || 
            '{"role": "superadmin"}'::jsonb
        WHERE id = v_user_id;

        -- Ensure Membership in at least one Organization (as 'owner' of the org)
        -- We pick the first active organization found.
        SELECT id INTO v_org_id FROM public.organizations WHERE is_active = true LIMIT 1;
        
        IF v_org_id IS NOT NULL THEN
            -- Link user
            INSERT INTO public.organization_members (organization_id, user_id, role)
            VALUES (v_org_id, v_user_id, 'owner')
            ON CONFLICT (organization_id, user_id) 
            DO UPDATE SET role = 'owner';
            
            -- Set as current organization in profile to avoid "null org" errors in App
            UPDATE public.profiles SET current_organization_id = v_org_id WHERE id = v_user_id;
        END IF;
    ELSE
        RAISE NOTICE 'User % not found. Please sign up first.', v_email;
    END IF;
END $$;
