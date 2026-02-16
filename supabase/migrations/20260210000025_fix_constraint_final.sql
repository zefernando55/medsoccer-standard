-- =====================================================
-- FINAL FIX (CORRECTED): UPDATE CONSTRAINTS & GRANT SUPERADMIN
-- =====================================================

-- 1. DROP the old restrictive constraint (Safe loop)
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

-- 2. ADD the new constraint including 'superadmin'
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check 
    CHECK (role IN ('superadmin', 'admin', 'medico', 'fisio', 'readaptador', 'jugador', 'nutricionista', 'owner'));

-- 3. APPLY THE HEALER LOGIC (Simplified Organization Selection)
DO $$
DECLARE
    v_email TEXT := 'zefernando55@gmail.com';
    v_user_id UUID;
    v_org_id UUID;
    v_current_org UUID;
BEGIN
    -- Find User (Case Insensitive)
    SELECT id INTO v_user_id FROM auth.users WHERE LOWER(email) = LOWER(v_email);

    IF v_user_id IS NOT NULL THEN
        -- Insert/Update Profile with 'superadmin'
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

        -- Ensure Membership in at least one Organization
        -- ERROR FIX: We removed 'WHERE is_active = true' to avoid column errors.
        -- We just pick the most recently created organization.
        SELECT id INTO v_org_id FROM public.organizations ORDER BY created_at DESC LIMIT 1;
        
        IF v_org_id IS NOT NULL THEN
            -- Link user as owner
            INSERT INTO public.organization_members (organization_id, user_id, role)
            VALUES (v_org_id, v_user_id, 'owner')
            ON CONFLICT (organization_id, user_id) 
            DO UPDATE SET role = 'owner';
            
            -- Set current_organization_id in profile
            -- Check if user already has one set
            SELECT current_organization_id INTO v_current_org FROM public.profiles WHERE id = v_user_id;
            
            IF v_current_org IS NULL THEN
                 UPDATE public.profiles SET current_organization_id = v_org_id WHERE id = v_user_id;
            END IF;
        END IF;
    ELSE
        RAISE NOTICE 'User % not found. Please sign up first.', v_email;
    END IF;
END $$;
