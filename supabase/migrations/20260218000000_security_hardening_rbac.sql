-- =====================================================
-- 🛡️ SECURITY HARDENING: GRANULAR RBAC & PRIVACY
-- =====================================================
-- This migration implements strict privacy rules:
-- 1. Staff can see all data in their organization.
-- 2. Players can ONLY see their own data.
-- 3. Superadmins maintain global access.
-- =====================================================

-- 1. Helper function to check if user is technical staff
CREATE OR REPLACE FUNCTION public.is_technical_staff()
RETURNS BOOLEAN AS $$
DECLARE
    v_role TEXT;
BEGIN
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    RETURN v_role IN ('admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'analista', 'staff');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 2. Helper function to get current player id for the user
CREATE OR REPLACE FUNCTION public.get_my_player_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT id FROM public.players WHERE user_id = auth.uid() LIMIT 1);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 3. APPLY GRANULAR POLICIES
DO $$
DECLARE
    v_table TEXT;
    v_schema TEXT := 'public';
BEGIN
    -- List of tables that contain player-specific data and need privacy hardening
    FOR v_table IN SELECT unnest(ARRAY[
        'injuries', 
        'treatments', 
        'sessions', 
        'wellness_logs', 
        'rpe_logs', 
        'body_composition', 
        'performance_test_results',
        'medical_consultations',
        'assessment_results',
        'nutrition_supplements',
        'player_menu_selections'
    ]) LOOP
        -- ONLY apply if the table exists
        IF EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = v_schema AND table_name = v_table
        ) THEN
            -- DROP previous Master Access policies
            EXECUTE format('DROP POLICY IF EXISTS "Master Access %1$s" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Org Access %1$s" ON %2$I.%1$I', v_table, v_schema);
            EXECUTE format('DROP POLICY IF EXISTS "Players can view their own %1$s" ON %2$I.%1$I', v_table, v_schema);

            -- NEW GRANULAR POLICY: STAFF vs PLAYER
            -- We assume these tables have a 'player_id' column for identification
            EXECUTE format('
                CREATE POLICY "Hardened Access %1$s" ON %2$I.%1$I 
                FOR ALL TO authenticated 
                USING (
                    public.is_superadmin()
                    OR (
                        organization_id = public.user_organization_id()
                        AND (
                            public.is_technical_staff()
                            OR player_id = public.get_my_player_id()
                        )
                    )
                )
                WITH CHECK (
                    public.is_superadmin()
                    OR (
                        organization_id = public.user_organization_id()
                        AND (
                            public.is_technical_staff()
                            OR player_id = public.get_my_player_id()
                        )
                    )
                )', v_table, v_schema);
        END IF;
    END LOOP;
END $$;

-- 4. SPECIAL CASE: Players Table
-- A player should be able to see themselves, but maybe not the whole list of players 
-- (unless we want them to see names for context in things like training).
-- For maximum privacy, we restrict the list.
DROP POLICY IF EXISTS "Master Access players" ON public.players;
CREATE POLICY "Hardened Access players" ON public.players
FOR SELECT TO authenticated
USING (
    public.is_superadmin() 
    OR (
        organization_id = public.user_organization_id()
        AND (
            public.is_technical_staff()
            OR id = public.get_my_player_id()
        )
    )
);

-- 5. STORAGE HARDENING
-- Make injury-media and documents private/authenticated only
UPDATE storage.buckets SET public = false WHERE id IN ('injury-media', 'documents');

-- Ensure storage policies are strict
DROP POLICY IF EXISTS "Public Read Access" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Read All" ON storage.objects;

-- Only technical staff or the owner can see sensitive media
CREATE POLICY "Sensitive Media Access"
ON storage.objects FOR SELECT
TO authenticated
USING (
    public.is_superadmin()
    OR (auth.uid() = owner)
    OR (
        bucket_id IN ('injury-media', 'documents') 
        AND public.is_technical_staff()
    )
    OR bucket_id IN ('images', 'exercise-videos') -- Non-sensitive are still viewable by all authenticated
);

-- 6. AUDIT LOGS PRIVACY
-- Only superadmins or the user who generated the log can see them (or admins for their org)
DROP POLICY IF EXISTS "Master Access audit_logs" ON public.audit_logs;
CREATE POLICY "Hardened Access audit_logs" ON public.audit_logs
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR (
        organization_id = public.user_organization_id()
        AND public.is_technical_staff()
    )
    OR profile_id = auth.uid()
);

-- 7. REFRESH SCHEMA
NOTIFY pgrst, 'reload schema';
