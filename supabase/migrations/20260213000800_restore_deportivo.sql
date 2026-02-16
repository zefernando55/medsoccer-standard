-- =====================================================
-- DEPORTIVO DE LA CORUÑA RESTORATION
-- =====================================================

DO $$
DECLARE
    v_user_id UUID;
    v_org_id UUID := 'd901de0a-c07a-4c22-990a-f000b0101010'; -- Fixed ID for Deportivo
BEGIN
    -- 1. Get User ID
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'zefernando55@icloud.com';
    
    IF v_user_id IS NULL THEN
        RAISE NOTICE 'USER NOT FOUND';
        RETURN;
    END IF;

    -- 2. Create Deportivo de la Coruña
    INSERT INTO public.organizations (id, name, slug, subscription_plan, is_active)
    VALUES (v_org_id, 'Deportivo de la Coruña', 'deportivo-la-coruna', 'enterprise', true)
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, is_active = true;

    -- 3. Link User as Owner
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (v_org_id, v_user_id, 'owner')
    ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'owner';

    -- 4. Set as current organization
    UPDATE public.profiles 
    SET current_organization_id = v_org_id 
    WHERE id = v_user_id;

END $$;
