-- Superadmin Organization Access Repair
-- Ensures that Superadmins (and specifically zefernando55@gmail.com) can SELECT any organization.
-- This fixes the issue where selecting an organization in the switcher results in a blank header if the superadmin isn't explicitly a member.

DO $$
BEGIN
    -- Drop existing policies
    EXECUTE 'DROP POLICY IF EXISTS "Enable read access for members" ON public.organizations';
    EXECUTE 'DROP POLICY IF EXISTS "Organizations are viewable by members" ON public.organizations';
    EXECUTE 'DROP POLICY IF EXISTS "Superadmin and Members Can View Organizations" ON public.organizations';

    -- Create select policy
    EXECUTE 'CREATE POLICY "Superadmin and Members Can View Organizations" ON public.organizations
    FOR SELECT
    USING (
        auth.uid() IN (SELECT user_id FROM organization_members WHERE organization_id = id)
        OR
        (SELECT role FROM profiles WHERE id = auth.uid()) = ''superadmin''
        OR
        auth.jwt() ->> ''email'' = ''zefernando55@gmail.com''
    )';
    
    -- Drop update policy
    EXECUTE 'DROP POLICY IF EXISTS "Enable update for owners" ON public.organizations';
    EXECUTE 'DROP POLICY IF EXISTS "Superadmin and Owners Can Update Organizations" ON public.organizations';

    -- Create update policy
    EXECUTE 'CREATE POLICY "Superadmin and Owners Can Update Organizations" ON public.organizations
    FOR UPDATE
    USING (
        auth.uid() IN (
            SELECT user_id FROM organization_members 
            WHERE organization_id = id AND role IN (''owner'', ''admin'')
        )
        OR
        (SELECT role FROM profiles WHERE id = auth.uid()) = ''superadmin''
        OR
        auth.jwt() ->> ''email'' = ''zefernando55@gmail.com''
    )';

END $$;
