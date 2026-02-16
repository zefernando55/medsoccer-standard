-- ====================================================================
-- MASTER SECURITY & SCHEMA PATCH (v5 - OMEGA)
-- ====================================================================
-- 1. Fix missing columns in profiles (avatar_url)
-- 2. Make is_superadmin() extremely inclusive
-- 3. Unified Master Access Policies for ALL tables
-- 4. Fix Calendar and Incidents insertion issues

-- 1. SCHEMA FIX: Add avatar_url to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- 2. ROBUST SUPERADMIN FUNCTION
-- Includes all suspected emails and roles.
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
DECLARE
    v_role TEXT;
    v_email TEXT;
BEGIN
    -- Get email from JWT
    v_email := auth.jwt() ->> 'email';
    
    -- Fallback: Get email and role from profiles (SECURITY DEFINER bypasses RLS)
    SELECT email, role INTO v_email, v_role 
    FROM public.profiles 
    WHERE id = auth.uid();
    
    RETURN (
        v_email IN (
            'zefernando55@gmail.com', 
            'zefernando55@icloud.com', 
            'admin@club.com', 
            'fernando@medsoccer.com'
        ) 
        OR v_role IN ('admin', 'superadmin')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. ROBUST ORGANIZATION DETECTION
CREATE OR REPLACE FUNCTION public.user_organization_id()
RETURNS UUID AS $$
DECLARE
    v_org_id UUID;
BEGIN
    -- 1. Try current organization from profile
    SELECT current_organization_id INTO v_org_id 
    FROM public.profiles 
    WHERE id = auth.uid();
    
    -- 2. If NULL, get ANY organization where the user is a member
    IF v_org_id IS NULL THEN
        SELECT organization_id INTO v_org_id
        FROM public.organization_members
        WHERE user_id = auth.uid()
        LIMIT 1;
    END IF;
    
    -- 3. If still NULL, maybe the user is a player (check players table)
    IF v_org_id IS NULL THEN
        SELECT organization_id INTO v_org_id
        FROM public.players
        WHERE user_id = auth.uid()
        LIMIT 1;
    END IF;
    
    RETURN v_org_id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 4. APPLY UNIFIED MASTER ACCESS POLICIES
-- =====================================================

DO $$
DECLARE
    v_table TEXT;
    v_schema TEXT := 'public';
BEGIN
    FOR v_table IN SELECT unnest(ARRAY[
        'players', 'staff', 'injuries', 'treatments', 'sessions',
        'wellness_logs', 'rpe_logs', 'incidents', 'calendar_events',
        'notifications', 'integrations_config', 'player_external_mapping',
        'external_load', 'daily_availability', 'performance_test_results',
        'performance_test_types', 'body_composition', 'medical_consultations',
        'exercises', 'methodology_phases', 'methodology_exercise_types',
        'methodology_treatment_techniques', 'organizations', 'assessments',
        'assessment_results', 'platform_integrations', 'club_settings',
        'methodology_config', 'vald_tests', 'profiles'
    ]) LOOP
        -- ONLY apply if the table exists
        IF EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = v_schema AND table_name = v_table
        ) THEN
            -- DROP ALL KNOWN POLICY NAMES TO START FRESH
            EXECUTE format('DROP POLICY IF EXISTS "Org Access %1$s" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Org Select %1$s" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Users can view their organization %1$s" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Users can insert %1$s" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Users can view %1$s" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Users can view their organizations" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Owners can update their organizations" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Master Access %1$s" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Superadmin and Members Can View Organizations" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Public profiles access" ON %2$I.%1$I', v_table, v_schema);
            
            -- CASE 1: Organizations Table
            IF v_table = 'organizations' THEN
                EXECUTE format('
                    CREATE POLICY "Master Access %1$s" ON %2$I.%1$I 
                    FOR ALL TO authenticated 
                    USING (
                        id IN (SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()) 
                        OR public.is_superadmin()
                    )', v_table, v_schema);
            
            -- CASE 2: Profiles Table (Allow self view/update + superadmin view all)
            ELSIF v_table = 'profiles' THEN
                EXECUTE format('
                    CREATE POLICY "Master Access %1$s" ON %2$I.%1$I 
                    FOR ALL TO authenticated 
                    USING (
                        id = auth.uid() 
                        OR public.is_superadmin()
                    )
                    WITH CHECK (
                        id = auth.uid() 
                        OR public.is_superadmin()
                    )', v_table, v_schema);

            ELSE
                -- CASE 3: Tables with organization_id (or NULL for legacy)
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_schema = v_schema AND table_name = v_table AND column_name = 'organization_id'
                ) THEN
                    EXECUTE format('
                        CREATE POLICY "Master Access %1$s" ON %2$I.%1$I 
                        FOR ALL TO authenticated 
                        USING (
                            organization_id = public.user_organization_id() 
                            OR public.is_superadmin()
                            OR organization_id IS NULL
                        ) 
                        WITH CHECK (
                            organization_id = public.user_organization_id() 
                            OR public.is_superadmin()
                            OR organization_id IS NULL
                        )', v_table, v_schema);
                ELSE
                    -- CASE 4: Tables without organization_id (Global tables)
                    EXECUTE format('
                        CREATE POLICY "Master Access %1$s" ON %2$I.%1$I 
                        FOR ALL TO authenticated 
                        USING (true) 
                        WITH CHECK (true)', v_table, v_schema);
                END IF;
            END IF;
        END IF;
    END LOOP;
END $$;

-- 5. Force Admin role and ensure emails are correct
UPDATE public.profiles SET role = 'admin' WHERE email IN ('zefernando55@gmail.com', 'zefernando55@icloud.com');

NOTIFY pgrst, 'reload schema';
