-- =====================================================
-- MASTER SECURITY RESET & SUPERADMIN UNBLOCK
-- =====================================================

-- 1. Ensure the am_i_superadmin function is PERFECT
CREATE OR REPLACE FUNCTION public.am_i_superadmin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_email text;
BEGIN
    -- Try to get email from auth.jwt() (fastest)
    v_email := (auth.jwt() ->> 'email')::text;
    
    -- Fallback to auth.users if metadata is missing
    IF v_email IS NULL THEN
        SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
    END IF;

    -- HARDCODE BYPASS for the user
    IF v_email IN ('zefernando55@gmail.com', 'zefernando55@icloud.com') THEN
        RETURN TRUE;
    END IF;

    -- Check Profile Role (last resort)
    RETURN EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() 
        AND (role = 'superadmin' OR role = 'admin')
    );
END;
$$;

-- 2. APPLY UNIVERSAL BYPASS TO ALL TABLES
DO $$
DECLARE
    tables text[] := ARRAY[
        'profiles',
        'organizations', 
        'organization_members',
        'players', 
        'injuries', 
        'treatments', 
        'sessions', 
        'exercises', 
        'wellness_logs', 
        'rpe_logs', 
        'incidents',
        'staff'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = t AND table_schema = 'public') THEN
            -- Enable RLS just in case it was disabled
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
            
            -- Create a "GOD MODE" policy for the superadmin
            EXECUTE format('
                DROP POLICY IF EXISTS "Superadmin God Mode %I" ON public.%I;
                CREATE POLICY "Superadmin God Mode %I" ON public.%I
                FOR ALL
                TO authenticated
                USING (public.am_i_superadmin())
                WITH CHECK (public.am_i_superadmin());
            ', t, t, t, t);
            
            -- Also ensure he can see EVERYTHING even if not explicitly defined in am_i_superadmin
            -- by adding the email check directly to the policy for redundancy
            EXECUTE format('
                DROP POLICY IF EXISTS "Email Bypass %I" ON public.%I;
                CREATE POLICY "Email Bypass %I" ON public.%I
                FOR ALL
                TO authenticated
                USING (auth.jwt() ->> ''email'' IN (''zefernando55@gmail.com'', ''zefernando55@icloud.com''))
                WITH CHECK (auth.jwt() ->> ''email'' IN (''zefernando55@gmail.com'', ''zefernando55@icloud.com''));
            ', t, t, t, t);
        END IF;
    END LOOP;
END $$;

-- 3. ENSURE PROFILE IS PERFECT
-- We already have the profile from the previous migration, but let's be double sure.
UPDATE public.profiles
SET role = 'superadmin'
WHERE email = 'zefernando55@icloud.com';

-- 4. Fix Organization Members (redundancy)
INSERT INTO public.organization_members (organization_id, user_id, role)
SELECT 'f1111111-2222-3333-4444-555555555555', id, 'owner'
FROM auth.users
WHERE email = 'zefernando55@icloud.com'
ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'owner';
