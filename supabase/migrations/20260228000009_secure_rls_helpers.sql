-- =====================================================
-- 🛡️ SECURE RLS HELPERS & DEFINITIVE ISOLATION
-- =====================================================
-- 1. Create SECURITY DEFINER helpers with SET search_path
-- 2. Use these helpers to avoid ANY infinite recursion
-- 3. Apply strict but performant isolation
-- =====================================================

-- 1. SECURE HELPERS (Bypass RLS on profiles/auth)
CREATE OR REPLACE FUNCTION public.get_my_org_id()
RETURNS UUID AS $$
    -- SECURITY DEFINER + search_path public allows reading profiles safely
    SELECT current_organization_id FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_superadmin_v2()
RETURNS BOOLEAN AS $$
    -- Check email from auth.users (direct system access)
    SELECT EXISTS (
        SELECT 1 FROM auth.users 
        WHERE id = auth.uid() 
        AND email IN ('zefernando55@gmail.com', 'zefernando55@icloud.com')
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = auth, public;

CREATE OR REPLACE FUNCTION public.is_staff_v2()
RETURNS BOOLEAN AS $$
    SELECT public.get_my_role() IN ('admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'analista', 'staff', 'superadmin');
$$ LANGUAGE sql STABLE;

-- 2. CLEANUP ALL CONFLICTING POLICIES
DO $$ 
DECLARE r RECORD;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('profiles', 'players', 'notifications')) 
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON ' || quote_ident(r.tablename);
    END LOOP;
END $$;

-- 3. APPLY CLEAN, NON-RECURSIVE POLICIES

-- PROFILES
CREATE POLICY "profiles_read_v2" ON public.profiles FOR SELECT TO authenticated
USING (id = auth.uid() OR public.is_superadmin_v2() OR current_organization_id = public.get_my_org_id());

CREATE POLICY "profiles_update_v2" ON public.profiles FOR UPDATE TO authenticated
USING (id = auth.uid() OR public.is_superadmin_v2());

-- PLAYERS
CREATE POLICY "players_read_v2" ON public.players FOR SELECT TO authenticated
USING (public.is_superadmin_v2() OR organization_id = public.get_my_org_id() OR user_id = auth.uid());

CREATE POLICY "players_all_v2" ON public.players FOR ALL TO authenticated
USING (public.is_superadmin_v2() OR organization_id = public.get_my_org_id())
WITH CHECK (public.is_superadmin_v2() OR organization_id = public.get_my_org_id());

-- NOTIFICATIONS
CREATE POLICY "notifications_read_v2" ON public.notifications FOR SELECT TO authenticated
USING (
    public.is_superadmin_v2() 
    OR (organization_id = public.get_my_org_id() AND public.is_staff_v2())
    OR sender_id = auth.uid() 
    OR recipient_id = auth.uid()
);

CREATE POLICY "notifications_insert_v2" ON public.notifications FOR INSERT TO authenticated
WITH CHECK (
    public.is_superadmin_v2() 
    OR organization_id = public.get_my_org_id()
    OR (organization_id IS NULL AND (sender_id = auth.uid() OR recipient_id = auth.uid()))
);

CREATE POLICY "notifications_update_v2" ON public.notifications FOR UPDATE TO authenticated
USING (sender_id = auth.uid() OR recipient_id = auth.uid());

-- 4. PERFORMANCE TUNING
CREATE INDEX IF NOT EXISTS idx_notifications_org_isolation ON notifications(organization_id, created_at DESC) WHERE deleted_at IS NULL;

-- 5. REFRESH
NOTIFY pgrst, 'reload schema';
