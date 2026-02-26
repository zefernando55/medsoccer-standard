-- =====================================================
-- 🛡️ SECURITY FIX: ELIMINATE RECURSION IN PROFILES
-- =====================================================
-- This migration fixes the "infinite recursion detected in policy" error.
-- Common cause: Policies on 'profiles' that perform subqueries on 'profiles'.
-- =====================================================

-- 1. Ensure helper functions are robust and SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.is_technical_staff()
RETURNS BOOLEAN AS $$
DECLARE
    v_role TEXT;
BEGIN
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    RETURN v_role IN ('admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'analista', 'staff', 'superadmin');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 2. Clean up ALL old policies on profiles to be 100% sure
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN 
        SELECT policyname 
        FROM pg_policies 
        WHERE schemaname = 'public' AND tablename = 'profiles'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.profiles', pol.policyname);
    END LOOP;
END $$;

-- 3. Create fresh, NON-RECURSIVE policies for profiles
-- A user can ALWAYS see and manage their own profile.
CREATE POLICY "profiles_self_access" ON public.profiles
FOR ALL TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- Staff can see other profiles in their organization.
-- We use SECURITY DEFINER functions to avoid recursion.
CREATE POLICY "profiles_org_staff_access" ON public.profiles
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR (
        current_organization_id = public.user_organization_id()
        AND public.is_technical_staff()
    )
);

-- Allow reading profiles for messaging/notifications context (basic info only if preferred, but here we keep it simple)
CREATE POLICY "profiles_read_for_context" ON public.profiles
FOR SELECT TO authenticated
USING (
    id IN (
        SELECT recipient_id FROM public.notifications WHERE sender_id = auth.uid()
        UNION
        SELECT sender_id FROM public.notifications WHERE recipient_id = auth.uid()
    )
);

-- 4. Fix notification_logs policy to be more efficient and avoid subquery recursion
DROP POLICY IF EXISTS "Technical Staff can view notification logs" ON public.notification_logs;
CREATE POLICY "notification_logs_staff_access" ON public.notification_logs
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR (
        -- If the log's recipient is in my org and I am staff
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = notification_logs.recipient_id
              AND p.current_organization_id = public.user_organization_id()
        )
        AND public.is_technical_staff()
    )
);

-- 5. Ensure RLS is enabled but cleaned
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- 6. Refresh
NOTIFY pgrst, 'reload schema';
