-- =====================================================
-- CLEAN START: PRUEBA FINAL ORGANIZATION
-- =====================================================

DO $$
DECLARE
    v_user_id UUID;
    v_org_id UUID := 'f1111111-2222-3333-4444-555555555555'; -- Fixed ID for Prueba Final
BEGIN
    -- 1. Get User ID
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'zefernando55@icloud.com';
    
    IF v_user_id IS NULL THEN
        RAISE NOTICE 'USER NOT FOUND';
        RETURN;
    END IF;

    -- 2. Create organization "Prueba Final"
    INSERT INTO public.organizations (id, name, slug, subscription_plan, is_active)
    VALUES (v_org_id, 'Prueba Final', 'prueba-final', 'enterprise', true)
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, is_active = true;

    -- 3. Link User as Owner and Member
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (v_org_id, v_user_id, 'owner')
    ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'owner';

    -- 4. Set as current organization in profile
    -- Also ensure the profile role is superadmin
    INSERT INTO public.profiles (id, email, role, current_organization_id, full_name)
    VALUES (v_user_id, 'zefernando55@icloud.com', 'superadmin', v_org_id, 'Fernando Admin')
    ON CONFLICT (id) DO UPDATE SET 
        role = 'superadmin', 
        current_organization_id = v_org_id,
        updated_at = NOW();

    -- 5. Force update auth metadata for the session
    UPDATE auth.users
    SET raw_user_meta_data = 
        COALESCE(raw_user_meta_data, '{}'::jsonb) || 
        '{"role": "superadmin", "full_name": "Fernando Admin"}'::jsonb
    WHERE id = v_user_id;

END $$;
