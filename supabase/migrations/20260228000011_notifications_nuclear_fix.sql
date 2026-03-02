-- =====================================================
-- 🛡️ NOTIFICATIONS RLS: NUCLEAR STABILITY FIX
-- =====================================================
-- This migration uses the most basic and direct policies possible
-- to avoid any chance of recursion or timeout.
-- =====================================================

-- 1. CLEANUP ALL POLICIES
DO $$ 
DECLARE r RECORD;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications') 
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON public.notifications';
    END LOOP;
END $$;

-- 2. THE SIMPLEST POSSIBLE SELECT POLICY
-- No complex role checks, just sender/recipient or organization.
-- We use a direct subquery but wrapped in a way that avoids loops.
CREATE POLICY "notifications_read_simple_v2" ON public.notifications
FOR SELECT TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
    OR organization_id IN (SELECT current_organization_id FROM profiles WHERE id = auth.uid())
);

-- 3. THE SIMPLEST POSSIBLE INSERT POLICY
CREATE POLICY "notifications_insert_simple_v2" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
    sender_id = auth.uid()
    OR organization_id IN (SELECT current_organization_id FROM profiles WHERE id = auth.uid())
);

-- 4. THE SIMPLEST POSSIBLE UPDATE POLICY
CREATE POLICY "notifications_update_simple_v2" ON public.notifications
FOR UPDATE TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
);

-- 5. ENSURE SUPERADMIN HAS ACCESS (Directly via Email)
CREATE POLICY "notifications_superadmin_read" ON public.notifications
FOR ALL TO authenticated
USING ((SELECT email FROM auth.users WHERE id = auth.uid()) IN ('zefernando55@gmail.com', 'zefernando55@icloud.com'));

-- 6. REFRESH
NOTIFY pgrst, 'reload schema';
