-- =====================================================
-- SECURITY FIX: Restrict methodology and superadmin access
-- =====================================================

-- 1. Tighten is_superadmin() function
-- Remove 'admin' role from superadmin check. 
-- In this system, 'admin' is for organization admins, and 'superadmin' is for platform admins.
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
DECLARE
    v_role TEXT;
    v_email TEXT;
BEGIN
    -- Get email from JWT
    v_email := auth.jwt() ->> 'email';
    
    -- Fallback: Get role from profiles (SECURITY DEFINER bypasses RLS)
    SELECT role INTO v_role 
    FROM public.profiles 
    WHERE id = auth.uid();
    
    RETURN (
        v_email IN (
            'zefernando55@gmail.com', 
            'zefernando55@icloud.com', 
            'admin@club.com', 
            'fernando@medsoccer.com'
        ) 
        OR v_role = 'superadmin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Ensure platform owners have the 'superadmin' role
UPDATE public.profiles 
SET role = 'superadmin' 
WHERE email IN (
    'zefernando55@gmail.com', 
    'zefernando55@icloud.com', 
    'admin@club.com', 
    'fernando@medsoccer.com'
);

-- 3. Fix Methodology Policies
-- We need to ensure that methodology items from one organization are NOT visible to others,
-- even if the user is an 'admin' (which is now properly distinguished from 'superadmin').
-- Also, restrict 'organization_id IS NULL' to SELECT only, to avoid accidental deletion of globals.

DO $$
DECLARE
    v_table TEXT;
BEGIN
    FOR v_table IN SELECT unnest(ARRAY[
        'methodology_phases', 
        'methodology_exercise_types', 
        'methodology_treatment_techniques',
        'methodology_supplement_types'
    ]) LOOP
        -- Drop broad Master Access policy
        EXECUTE format('DROP POLICY IF EXISTS "Master Access %1$s" ON public.%1$I', v_table);
        -- Also drop the specific one from 20260217
        EXECUTE format('DROP POLICY IF EXISTS "Users can view supplement types of their organization" ON public.%1$I', v_table);
        EXECUTE format('DROP POLICY IF EXISTS "Admins can manage supplement types" ON public.%1$I', v_table);
        -- Drop the new policy names in case they already exist from a partial run
        EXECUTE format('DROP POLICY IF EXISTS "View methodology %1$s" ON public.%1$I', v_table);
        EXECUTE format('DROP POLICY IF EXISTS "Manage methodology %1$s" ON public.%1$I', v_table);
        
        -- Create specific SELECT policy: Own Org OR Superadmin OR Global Default
        EXECUTE format('
            CREATE POLICY "View methodology %1$s" ON public.%1$I 
            FOR SELECT TO authenticated 
            USING (
                organization_id = public.user_organization_id() 
                OR public.is_superadmin()
                OR organization_id IS NULL
            )', v_table);
            
        -- Create specific MANAGE policy: Own Org OR Superadmin (Global defaults cannot be edited by normal admins)
        EXECUTE format('
            CREATE POLICY "Manage methodology %1$s" ON public.%1$I 
            FOR ALL TO authenticated 
            USING (
                organization_id = public.user_organization_id() 
                OR public.is_superadmin()
            )
            WITH CHECK (
                organization_id = public.user_organization_id() 
                OR public.is_superadmin()
            )', v_table);
    END LOOP;
END $$;

-- 4. Audit existing methodology data
-- If any methodology item has organization_id IS NULL but shouldn't be global, it might be a remnant.
-- However, we can't easily know which org it belongs to unless we have a creator_id.
-- For now, we rely on the tightened is_superadmin() to prevent cross-tenant leakage.

NOTIFY pgrst, 'reload schema';
