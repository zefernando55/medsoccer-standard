-- =====================================================
-- SUPERADMIN MEMBERSHIP FIX
-- =====================================================
-- Ensure the superadmin is a member (owner) of ALL organizations.
-- This ensures the app always has a valid organization context.
-- =====================================================

DO $$
DECLARE
    v_user_id UUID;
    v_org RECORD;
BEGIN
    -- Get User ID
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'zefernando55@gmail.com';

    IF v_user_id IS NOT NULL THEN
        -- Iterate over ALL organizations
        FOR v_org IN SELECT id FROM public.organizations LOOP
            
            -- Insert as OWNER if not already present
            INSERT INTO public.organization_members (organization_id, user_id, role)
            VALUES (v_org.id, v_user_id, 'owner')
            ON CONFLICT (organization_id, user_id) 
            DO UPDATE SET role = 'owner'; -- Force upgrade to owner if was something else
            
        END LOOP;
        
        -- Also ensure profile is definitely superadmin
        UPDATE public.profiles SET role = 'superadmin' WHERE id = v_user_id;

        -- Create a "Superadmin Context" table entry if needed (optional)
        -- Currently existing logic relies on organization_members
    END IF;
END $$;
