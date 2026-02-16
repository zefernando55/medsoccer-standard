-- =====================================================
-- REVERT TO ADMIN ROLE
-- =====================================================
-- Revert the 'owner' experiment and go back to 'admin' role.
-- =====================================================

DO $$
DECLARE
    v_user_id UUID;
BEGIN
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'zefernando55@gmail.com';

    IF v_user_id IS NOT NULL THEN
        -- A. Update Profile Role
        UPDATE public.profiles 
        SET role = 'admin' 
        WHERE id = v_user_id;

        -- B. Update Org Members Role (for ALL orgs)
        UPDATE public.organization_members 
        SET role = 'admin' 
        WHERE user_id = v_user_id;
        
        -- C. Update Auth Metadata (This is critical)
        UPDATE auth.users
        SET raw_user_meta_data = 
            COALESCE(raw_user_meta_data, '{}'::jsonb) || 
            '{"role": "admin", "full_name": "Super Admin"}'::jsonb
        WHERE id = v_user_id;

    END IF;
END $$;
