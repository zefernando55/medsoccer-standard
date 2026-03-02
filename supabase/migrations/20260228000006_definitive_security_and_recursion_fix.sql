-- =====================================================
-- 🛡️ DEFINITIVE SECURITY & RECURSION FIX
-- =====================================================
-- 1. Fix infinite recursion in profiles
-- 2. Restore superadmin bypass for @zefernando55
-- 3. Handle NULL organization cases for safety
-- =====================================================

-- 1. CLEANUP PREVIOUS POLICIES
DO $$ 
DECLARE 
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('profiles', 'players', 'notifications')) 
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON ' || quote_ident(r.tablename);
    END LOOP;
END $$;

-- 2. PROFILES POLICIES (No recursion)
-- Self access is always allowed
CREATE POLICY "profiles_self_all" ON public.profiles FOR ALL TO authenticated USING (id = auth.uid());

-- Org access using the SECURITY DEFINER helper to avoid recursion
CREATE POLICY "profiles_org_read" ON public.profiles FOR SELECT TO authenticated 
USING (
    public.is_superadmin() 
    OR current_organization_id = public.user_organization_id()
);

-- 3. PLAYERS POLICIES
CREATE POLICY "players_org_read" ON public.players FOR SELECT TO authenticated 
USING (
    public.is_superadmin() 
    OR organization_id = public.user_organization_id()
);

CREATE POLICY "players_org_write" ON public.players FOR INSERT TO authenticated 
WITH CHECK (
    public.is_superadmin() 
    OR organization_id = public.user_organization_id()
);

-- 4. NOTIFICATIONS POLICIES
CREATE POLICY "notifications_org_read" ON public.notifications FOR SELECT TO authenticated 
USING (
    public.is_superadmin() 
    OR (
        organization_id = public.user_organization_id()
        AND (public.is_technical_staff() OR sender_id = auth.uid() OR recipient_id = auth.uid())
    )
    OR (organization_id IS NULL AND (sender_id = auth.uid() OR recipient_id = auth.uid()))
);

CREATE POLICY "notifications_org_insert" ON public.notifications FOR INSERT TO authenticated 
WITH CHECK (
    public.is_superadmin() 
    OR organization_id = public.user_organization_id()
    OR (organization_id IS NULL AND public.user_organization_id() IS NULL)
);

CREATE POLICY "notifications_org_update" ON public.notifications FOR UPDATE TO authenticated 
USING (
    sender_id = auth.uid() 
    OR recipient_id = auth.uid()
);

-- 5. HEAL PROFILES
-- Ensure superadmin has access but doesn't necessarily need a fixed org_id to see others
-- but for regular users, we need to ensure their profiles have the org_id.

-- 6. REFRESH
NOTIFY pgrst, 'reload schema';
