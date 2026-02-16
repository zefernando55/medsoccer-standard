-- =====================================================
-- MASTER REPAIR: ORG + PROFILE + PERMISSIONS
-- =====================================================

DO $$
DECLARE
    v_user_id UUID;
    v_org_id UUID := '00000000-0000-0000-0000-000000000001';
BEGIN
    -- 1. Get User ID
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'zefernando55@icloud.com';
    
    IF v_user_id IS NULL THEN
        RAISE NOTICE 'USER NOT FOUND IN AUTH.USERS';
        RETURN;
    END IF;

    -- 2. Ensure Organization exists
    INSERT INTO public.organizations (id, name, slug, subscription_plan, is_active)
    VALUES (v_org_id, 'Medsoccer Pro', 'medsoccer-pro', 'enterprise', true)
    ON CONFLICT (id) DO UPDATE SET is_active = true;

    -- 3. Update User Profile explicitly
    INSERT INTO public.profiles (id, email, full_name, role, current_organization_id)
    VALUES (v_user_id, 'zefernando55@icloud.com', 'Fernando Admin', 'superadmin', v_org_id)
    ON CONFLICT (id) DO UPDATE SET 
        role = 'superadmin',
        email = 'zefernando55@icloud.com',
        current_organization_id = v_org_id;

    -- 4. Ensure Membership exists
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (v_org_id, v_user_id, 'owner')
    ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'owner';

END $$;
