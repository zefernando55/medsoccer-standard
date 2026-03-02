-- =====================================================
-- 🛡️ SECURITY HARDENING & ISOLATION FIX
-- =====================================================
-- 1. PURGE ALL POLICIES to start from clean state
-- 2. Strictly isolate profiles, players, and notifications by organization
-- 3. Only Superadmin sees EVERYTHING, but only if they request it via Admin Views
-- =====================================================

-- 1. CLEANUP EVERYTHING
DO $$ 
DECLARE 
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('profiles', 'players', 'notifications')) 
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON ' || quote_ident(r.tablename);
    END LOOP;
END $$;

-- 2. PROFILES POLICY
-- Allow viewing profiles within the same organization.
CREATE POLICY "profiles_org_isolation" ON public.profiles
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR current_organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
);

-- 3. PLAYERS POLICY
-- Allow viewing players within the same organization.
CREATE POLICY "players_org_isolation" ON public.players
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
);

-- 4. NOTIFICATIONS POLICY
-- SELECT: Technical staff sees their org, players see their own.
CREATE POLICY "notifications_org_isolation" ON public.notifications
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR (
        organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
        AND (
            public.is_technical_staff() 
            OR sender_id = auth.uid() 
            OR recipient_id = auth.uid()
        )
    )
);

-- INSERT: Can only insert into your own organization
CREATE POLICY "notifications_insert_strict" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
    public.is_superadmin()
    OR organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
);

-- UPDATE: Can only update if you are sender or recipient
CREATE POLICY "notifications_update_status" ON public.notifications
FOR UPDATE TO authenticated
USING (
    sender_id = auth.uid() 
    OR recipient_id = auth.uid()
);

-- 5. REFRESH CACHE
NOTIFY pgrst, 'reload schema';
