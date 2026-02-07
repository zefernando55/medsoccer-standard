-- =====================================================
-- FIX: Organization Membership Roles
-- =====================================================
-- Ensures that if a user has a role of 'admin' or 'owner'
-- in their profile, they are also an 'owner' in the
-- organization_members table for their current organization.
-- =====================================================

DO $$ 
DECLARE
    r RECORD;
BEGIN
    FOR r IN 
        SELECT id, role, current_organization_id 
        FROM public.profiles 
        WHERE current_organization_id IS NOT NULL 
        AND role IN ('admin', 'owner')
    LOOP
        -- Check if membership exists
        IF EXISTS (
            SELECT 1 FROM public.organization_members 
            WHERE user_id = r.id AND organization_id = r.current_organization_id
        ) THEN
            -- Update role to owner if they are admin in profile
            UPDATE public.organization_members 
            SET role = 'owner' 
            WHERE user_id = r.id AND organization_id = r.current_organization_id;
        ELSE
            -- Create membership
            INSERT INTO public.organization_members (organization_id, user_id, role)
            VALUES (r.current_organization_id, r.id, 'owner');
        END IF;
    END LOOP;
END $$;
