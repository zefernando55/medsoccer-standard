-- =====================================================
-- 🛡️ FINAL STABILITY FIX: ELIMINATE RECURSION + SUPERADMIN
-- =====================================================
-- This migration ensures that we don't hit infinite recursion
-- in profile queries and that superadmins can always see data.
-- =====================================================

-- 1. PURGE POLICIES
DO $$ 
DECLARE 
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('profiles', 'players', 'notifications')) 
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON ' || quote_ident(r.tablename);
    END LOOP;
END $$;

-- 2. ROBUST HELPERS (Pre-calculated or from auth.users)
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
BEGIN
    -- Query auth.users directly (SECURITY DEFINER bypasses RLS on profiles)
    RETURN (SELECT email FROM auth.users WHERE id = auth.uid()) IN ('zefernando55@gmail.com', 'zefernando55@icloud.com');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.user_organization_id()
RETURNS UUID AS $$
BEGIN
    -- SECURITY DEFINER bypasses RLS on profiles
    RETURN (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. APPLY CLEAN POLICIES
-- PROFILES: Self + Same Org + Superadmin
CREATE POLICY "profiles_select_policy_final" ON public.profiles
FOR SELECT TO authenticated
USING (
    id = auth.uid()
    OR public.is_superadmin()
    OR current_organization_id = public.user_organization_id()
);

CREATE POLICY "profiles_update_self_final" ON public.profiles
FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- PLAYERS: Same Org + Superadmin
CREATE POLICY "players_select_policy_final" ON public.players
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR organization_id = public.user_organization_id()
    OR user_id = auth.uid()
);

CREATE POLICY "players_write_policy_final" ON public.players
FOR ALL TO authenticated
USING (
    public.is_superadmin()
    OR organization_id = public.user_organization_id()
)
WITH CHECK (
    public.is_superadmin()
    OR organization_id = public.user_organization_id()
);

-- NOTIFICATIONS: Isolation
CREATE POLICY "notifications_select_policy_final" ON public.notifications
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR organization_id = public.user_organization_id() 
    OR sender_id = auth.uid()
    OR recipient_id = auth.uid()
);

CREATE POLICY "notifications_insert_policy_final" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
    public.is_superadmin()
    OR organization_id = public.user_organization_id()
    -- Allow sending messages even if org is not set yet for mobile users
    OR (organization_id IS NULL AND (sender_id = auth.uid() OR recipient_id = auth.uid()))
);

CREATE POLICY "notifications_update_policy_final" ON public.notifications
FOR UPDATE TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
);

-- 4. EMERGENCY DATA FIX: Set default organization for Superadmin if missing
-- This ensures the dashboard doesn't break if the superadmin profile is incomplete.
UPDATE public.profiles p
SET current_organization_id = (SELECT id FROM public.organizations ORDER BY created_at ASC LIMIT 1)
WHERE (SELECT email FROM auth.users WHERE id = p.id) IN ('zefernando55@gmail.com', 'zefernando55@icloud.com')
  AND current_organization_id IS NULL;

-- 5. REFRESH
NOTIFY pgrst, 'reload schema';
