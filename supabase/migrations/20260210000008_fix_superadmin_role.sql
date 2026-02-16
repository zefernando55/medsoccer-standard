-- =====================================================
-- FIX SUPERADMIN ROLE
-- =====================================================
-- Ascend zefernando55@gmail.com to OWNER in all organizations
-- =====================================================

DO $$
DECLARE
    v_user_id UUID;
BEGIN
    -- 1. Get User ID from Profiles
    SELECT id INTO v_user_id FROM public.profiles WHERE email = 'zefernando55@gmail.com';

    IF v_user_id IS NOT NULL THEN
        -- 2. Update Role in Profiles
        UPDATE public.profiles 
        SET role = 'owner' 
        WHERE id = v_user_id;

        -- 3. Update Role in Organization Members (for all orgs they belong to)
        UPDATE public.organization_members 
        SET role = 'owner' 
        WHERE user_id = v_user_id;
        
        -- 4. Create a default organization member entry if none exists (Safety net)
        -- Gets the default org id
        INSERT INTO public.organization_members (organization_id, user_id, role)
        SELECT id, v_user_id, 'owner'
        FROM public.organizations
        WHERE is_default = true
        ON CONFLICT (organization_id, user_id) 
        DO UPDATE SET role = 'owner';
        
    END IF;
END $$;
