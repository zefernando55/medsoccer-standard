-- =====================================================
-- 🛡️ PROFILES SECURITY HARDENING
-- =====================================================
-- 1. Ensure NO RECURSION in profiles policy
-- 2. Make policies ultra-robust
-- =====================================================

-- 1. DROP ALL PREVIOUS PROFILES POLICIES
DO $$ 
DECLARE r RECORD;
BEGIN
    FOR r IN (SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles') 
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON public.profiles';
    END LOOP;
END $$;

-- 2. SELF ACCESS (Bypasses org check)
CREATE POLICY "profiles_read_self" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "profiles_update_self" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid());

-- 3. ORG ACCESS (Using SD helper to avoid recursion)
CREATE POLICY "profiles_read_org" ON public.profiles FOR SELECT TO authenticated 
USING (
    public.is_superadmin() 
    OR current_organization_id = public.user_organization_id()
);

-- 4. PLAYER DATA HEALING (Emergency)
-- If a profile has no organization but the player table does, sync them.
UPDATE public.profiles p
SET current_organization_id = pl.organization_id
FROM public.players pl
WHERE p.id = pl.user_id
  AND p.current_organization_id IS NULL;

-- 5. REFRESH
NOTIFY pgrst, 'reload schema';
