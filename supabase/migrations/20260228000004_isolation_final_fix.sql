-- =====================================================
-- 🛡️ FINAL SECURITY REHABILITATION
-- =====================================================
-- 1. Reset all policies for critical tables
-- 2. Strictly isolate by organization_id
-- 3. Superadmin bypass ONLY for explicit admin views (internal)
-- =====================================================

-- 1. CLEANUP
DO $$ 
DECLARE 
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('profiles', 'players', 'notifications')) 
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON ' || quote_ident(r.tablename);
    END LOOP;
END $$;

-- 2. NEW STRICT POLICIES
-- PROFILES: You see your own, and others in your org.
CREATE POLICY "profiles_isolation" ON public.profiles
FOR SELECT TO authenticated
USING (
    id = auth.uid()
    OR current_organization_id = (SELECT p2.current_organization_id FROM public.profiles p2 WHERE p2.id = auth.uid())
);

-- PLAYERS: Isolate by organization_id column
CREATE POLICY "players_isolation" ON public.players
FOR SELECT TO authenticated
USING (
    organization_id = (SELECT p.current_organization_id FROM public.profiles p WHERE p.id = auth.uid())
);

CREATE POLICY "players_insert_isolation" ON public.players
FOR INSERT TO authenticated
WITH CHECK (
    organization_id = (SELECT p.current_organization_id FROM public.profiles p WHERE p.id = auth.uid())
);

-- NOTIFICATIONS: Isolation by organization_id
-- Staff sees all in org, Players see their own.
CREATE POLICY "notifications_isolation_select" ON public.notifications
FOR SELECT TO authenticated
USING (
    organization_id = (SELECT p.current_organization_id FROM public.profiles p WHERE p.id = auth.uid())
    AND (
        public.is_technical_staff()
        OR sender_id = auth.uid()
        OR recipient_id = auth.uid()
    )
);

CREATE POLICY "notifications_isolation_insert" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
    organization_id = (SELECT p.current_organization_id FROM public.profiles p WHERE p.id = auth.uid())
);

CREATE POLICY "notifications_isolation_update" ON public.notifications
FOR UPDATE TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
);

-- 3. FIX FOR SUPERADMIN (Avoid bypass at policy level, rely on code filters)
-- We remove the public.is_superadmin() OR condition to prevent leakage in the club dashboards.

-- 4. REFRESH
NOTIFY pgrst, 'reload schema';
