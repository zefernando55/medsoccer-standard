-- =====================================================
-- FORCE SUPERADMIN ROLE - NUCLEAR OPTION
-- =====================================================
-- 1. Updates profiles table
-- 2. Updates organization_members table
-- 3. Updates auth.users metadata (often the culprit for caching)
-- =====================================================

DO $$
DECLARE
    v_user_id UUID;
BEGIN
    -- Get User ID
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'zefernando55@gmail.com';

    IF v_user_id IS NOT NULL THEN
        -- A. Update Profile Role
        UPDATE public.profiles 
        SET role = 'owner' 
        WHERE id = v_user_id;

        -- B. Update Org Members Role (for ALL orgs)
        UPDATE public.organization_members 
        SET role = 'owner' 
        WHERE user_id = v_user_id;
        
        -- C. Update Auth Metadata (This is critical as sessions use this)
        UPDATE auth.users
        SET raw_user_meta_data = 
            COALESCE(raw_user_meta_data, '{}'::jsonb) || 
            '{"role": "owner", "full_name": "Super Admin"}'::jsonb
        WHERE id = v_user_id;

    END IF;
END $$;
