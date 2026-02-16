-- =====================================================
-- FIX ADMIN PERMISSIONS & DEFINITIONS
-- =====================================================

-- 1. Update is_superadmin() to be role-aware
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
DECLARE
    v_role text;
    v_email text;
BEGIN
    SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    
    RETURN v_email = 'zefernando55@gmail.com' OR v_role = 'admin';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Force admin@club.com to be 'admin' (Super Admin)
DO $$
DECLARE
    v_user_id UUID;
BEGIN
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'admin@club.com';

    IF v_user_id IS NOT NULL THEN
        UPDATE public.profiles SET role = 'admin' WHERE id = v_user_id;
        
        -- Update metadata just in case
        UPDATE auth.users
        SET raw_user_meta_data = 
            COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
        WHERE id = v_user_id;
    END IF;
END $$;

-- 3. Grant Explicit Execute Permissions on our new RPCs
GRANT EXECUTE ON FUNCTION public.get_admin_organizations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_org_details_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_add_user_to_org(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_org_members_admin(UUID) TO authenticated;

