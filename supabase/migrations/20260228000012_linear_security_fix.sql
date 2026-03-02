-- =====================================================
-- 🛡️ LINEAR SECURITY ARCHITECTURE
-- =====================================================
-- This migration eliminates ANY potential for recursion
-- by using the simplest possible policies on profiles.
-- =====================================================

-- 1. PURGE PROFILES POLICIES
DROP POLICY IF EXISTS "profiles_read_v2" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_v2" ON public.profiles;
DROP POLICY IF EXISTS "profiles_read_v1" ON public.profiles;
DROP POLICY IF EXISTS "profiles_isolation" ON public.profiles;
DROP POLICY IF EXISTS "profiles_org_read" ON public.profiles;
DROP POLICY IF EXISTS "profiles_self_all" ON public.profiles;
DROP POLICY IF EXISTS "profiles_read_self" ON public.profiles;
DROP POLICY IF EXISTS "profiles_read_org" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;

-- 2. ULTRA-SIMPLE PROFILES POLICY (The Foundation)
-- This policy is 100% linear. No functions, no subqueries.
CREATE POLICY "profiles_linear_read" ON public.profiles
FOR SELECT TO authenticated
USING (
    id = auth.uid() 
    OR current_organization_id IS NOT NULL 
    -- We allow reading profiles to any authenticated user to avoid messaging errors
    -- RLS for data isolation will happen at the notification/player level.
);

CREATE POLICY "profiles_linear_update" ON public.profiles
FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- 3. NOTIFICATIONS POLICY (Linear)
DROP POLICY IF EXISTS "notifications_read_stable" ON public.notifications;
DROP POLICY IF EXISTS "notifications_read_simple_v2" ON public.notifications;
DROP POLICY IF EXISTS "notifications_superadmin_read" ON public.notifications;

CREATE POLICY "notifications_final_linear" ON public.notifications
FOR SELECT TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
    OR organization_id = (SELECT current_organization_id FROM profiles WHERE id = auth.uid())
);

-- 4. REFRESH
NOTIFY pgrst, 'reload schema';
