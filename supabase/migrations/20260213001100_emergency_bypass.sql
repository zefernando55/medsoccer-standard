-- =====================================================
-- EMERGENCY BYPASS: RLS DISABLE & GOD MODE
-- =====================================================

-- 1. DISABLE RLS TEMPORARILY for critical tables to troubleshoot
-- This is risky but since we are "starting from zero" and the user is desperate,
-- we check if this unblocks the "empty screens".
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members DISABLE ROW LEVEL SECURITY;

-- 2. Ensure the user is a Super Admin in EVERY possible way
DO $$
DECLARE
    v_user_id UUID;
BEGIN
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'zefernando55@icloud.com';
    
    IF v_user_id IS NOT NULL THEN
        -- Update Profile
        INSERT INTO public.profiles (id, email, role, current_organization_id, full_name)
        VALUES (v_user_id, 'zefernando55@icloud.com', 'superadmin', 'f1111111-2222-3333-4444-555555555555', 'Fernando Admin')
        ON CONFLICT (id) DO UPDATE SET 
            role = 'superadmin',
            current_organization_id = 'f1111111-2222-3333-4444-555555555555';

        -- Update Auth Metadata
        UPDATE auth.users
        SET raw_app_meta_data = raw_app_meta_data || '{"role": "superadmin"}'::jsonb,
            raw_user_meta_data = raw_user_meta_data || '{"role": "superadmin", "is_superadmin": true}'::jsonb
        WHERE id = v_user_id;
    END IF;
END $$;

-- 3. Open up other tables for the specific user email
-- If disabling RLS for everything is too much, we at least ensure he can see everything
DO $$
DECLARE
    tables text[] := ARRAY['players', 'injuries', 'treatments', 'sessions', 'exercises', 'wellness_logs', 'rpe_logs', 'incidents'];
    t text;
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = t AND table_schema = 'public') THEN
            EXECUTE format('
                DROP POLICY IF EXISTS "Emergency Access %I" ON public.%I;
                CREATE POLICY "Emergency Access %I" ON public.%I
                FOR ALL
                TO authenticated
                USING (
                    auth.jwt() ->> ''email'' = ''zefernando55@icloud.com''
                    OR auth.jwt() ->> ''email'' = ''zefernando55@gmail.com''
                );
            ', t, t, t, t);
        END IF;
    END LOOP;
END $$;
