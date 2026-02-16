-- =====================================================
-- ULTIMATE HEALER SCRIPT
-- =====================================================
-- 1. Finds user by email (Case Insensitive)
-- 2. Ensures Profile exists (Creates it if missing)
-- 3. Forces 'superadmin' role
-- 4. Ensures membership in default organization
-- =====================================================

DO $$
DECLARE
    v_email TEXT := 'zefernando55@icloud.com';
    v_user_id UUID;
    v_org_id UUID;
BEGIN
    -- 1. Find User ID (Case Insensitive)
    SELECT id INTO v_user_id FROM auth.users WHERE LOWER(email) = LOWER(v_email);

    IF v_user_id IS NULL THEN
        RAISE NOTICE 'User % not found in auth.users', v_email;
        RETURN;
    END IF;

    -- 2. Ensure Profile Exists
    INSERT INTO public.profiles (id, email, full_name, role)
    VALUES (
        v_user_id, 
        v_email, 
        'Super Admin', 
        'superadmin'
    )
    ON CONFLICT (id) DO UPDATE 
    SET role = 'superadmin', email = v_email; -- Force Update

    -- 3. Update Auth Metadata (Crucial for Session)
    UPDATE auth.users
    SET raw_user_meta_data = 
        COALESCE(raw_user_meta_data, '{}'::jsonb) || 
        '{"role": "superadmin", "full_name": "Super Admin"}'::jsonb
    WHERE id = v_user_id;

    -- 4. Find or Create a Default Organization
    -- Try to find an org named 'Medsoccer Pro' or 'Demo', or take the first one
    SELECT id INTO v_org_id FROM public.organizations WHERE is_active = true LIMIT 1;
    
    IF v_org_id IS NOT NULL THEN
        -- Link user to this org as owner
        INSERT INTO public.organization_members (organization_id, user_id, role)
        VALUES (v_org_id, v_user_id, 'owner')
        ON CONFLICT (organization_id, user_id) 
        DO UPDATE SET role = 'owner';

        -- 5. CRITICAL FIX: Set the current_organization_id on the profile
        UPDATE public.profiles 
        SET current_organization_id = v_org_id 
        WHERE id = v_user_id;
    END IF;

    -- 5. Fix RLS just in case (Grant generic access to everything for this specific user ID)
    -- We are using the policies created in previous steps, but let's re-verify specific supers
    
END $$;
