-- =====================================================
-- 🛡️ NOTIFICATIONS RLS: SIMPLE & STABLE
-- =====================================================
-- 1. Drop complex policies
-- 2. Use a direct, non-recursive approach
-- 3. Ensure superadmin always wins
-- =====================================================

-- 1. CLEANUP
DROP POLICY IF EXISTS "notifications_read_v2" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_v2" ON public.notifications;
DROP POLICY IF EXISTS "notifications_update_v2" ON public.notifications;
DROP POLICY IF EXISTS "notifications_isolation_select" ON public.notifications;
DROP POLICY IF EXISTS "notifications_isolation_insert" ON public.notifications;
DROP POLICY IF EXISTS "notifications_select_policy_final" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_policy_final" ON public.notifications;
DROP POLICY IF EXISTS "notifications_update_policy_final" ON public.notifications;

-- 2. SIMPLE, DIRECT SELECT POLICY
-- We use a direct subquery which is usually safe if profiles RLS is also simple.
-- However, to be 100% safe, we use the SECURITY DEFINER get_my_org_id() we created before.
CREATE POLICY "notifications_read_stable" ON public.notifications
FOR SELECT TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
    OR (
        -- If I'm staff and the notification belongs to my organization
        organization_id = public.get_my_org_id()
        AND public.is_staff_v2()
    )
    OR public.is_superadmin_v2()
);

-- 3. SIMPLE INSERT POLICY
CREATE POLICY "notifications_insert_stable" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
    sender_id = auth.uid()
    OR public.is_superadmin_v2()
    OR organization_id = public.get_my_org_id()
);

-- 4. SIMPLE UPDATE POLICY
CREATE POLICY "notifications_update_stable" ON public.notifications
FOR UPDATE TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
    OR public.is_superadmin_v2()
);

-- 5. REFRESH
NOTIFY pgrst, 'reload schema';
