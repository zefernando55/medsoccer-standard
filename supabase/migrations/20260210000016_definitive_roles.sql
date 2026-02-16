-- =====================================================
-- DEFINITIVE ROLE & RLS FIX
-- =====================================================
-- 1. Ensure 'superadmin' is valid (if using check constraint)
-- 2. Grant 'superadmin' role to specific users
-- 3. Create global RLS policies for 'superadmin' on critical tables
-- =====================================================

-- 2. Assign Superadmin Role
DO $$
DECLARE
    v_user1 UUID;
    v_user2 UUID;
BEGIN
    SELECT id INTO v_user1 FROM auth.users WHERE email = 'zefernando55@gmail.com';
    SELECT id INTO v_user2 FROM auth.users WHERE email = 'admin@club.com';

    -- Update User 1
    IF v_user1 IS NOT NULL THEN
        UPDATE public.profiles SET role = 'superadmin' WHERE id = v_user1;
        -- Update metadata
        UPDATE auth.users 
        SET raw_user_meta_data = 
            COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"role": "superadmin"}'::jsonb
        WHERE id = v_user1;
        
        -- Also update organization_members to reflect this high status (optional but good for consistency)
        UPDATE public.organization_members SET role = 'owner' WHERE user_id = v_user1; 
    END IF;

    -- Update User 2
    IF v_user2 IS NOT NULL THEN
        UPDATE public.profiles SET role = 'superadmin' WHERE id = v_user2;
        -- Update metadata
        UPDATE auth.users 
        SET raw_user_meta_data = 
            COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"role": "superadmin"}'::jsonb
        WHERE id = v_user2;
        
        UPDATE public.organization_members SET role = 'owner' WHERE user_id = v_user2;
    END IF;
END $$;


-- 3. KEY STEP: GLOBAL RLS POLICIES FOR SUPERADMIN
-- This removes the need for RPC hacks. A superadmin can SELECT anything.

-- Policy for Organizations
DROP POLICY IF EXISTS "Superadmin can view all orgs" ON public.organizations;
CREATE POLICY "Superadmin can view all orgs" ON public.organizations
    FOR SELECT
    USING (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'superadmin'
    );

-- Policy for Profiles (To see all users)
DROP POLICY IF EXISTS "Superadmin can view all profiles" ON public.profiles;
CREATE POLICY "Superadmin can view all profiles" ON public.profiles
    FOR SELECT
    USING (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'superadmin'
    );

-- Policy for Organization Members
DROP POLICY IF EXISTS "Superadmin can view all memberships" ON public.organization_members;
CREATE POLICY "Superadmin can view all memberships" ON public.organization_members
    FOR SELECT
    USING (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'superadmin'
    );

-- Allow Superadmin to UPDATE Organizations (e.g. change settings)
DROP POLICY IF EXISTS "Superadmin can update all orgs" ON public.organizations;
CREATE POLICY "Superadmin can update all orgs" ON public.organizations
    FOR UPDATE
    USING (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'superadmin'
    );
