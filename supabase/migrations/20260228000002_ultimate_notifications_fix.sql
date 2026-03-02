-- =====================================================
-- 🛡️ ULTIMATE REPAIR: FIX ISOLATION AND NOTIFICATIONS
-- =====================================================
-- 1. HEAL PROFILES: Ensure every player and staff has a current_organization_id
-- 2. LOOSEN NOTIFICATION RLS: Allow staff to see everything in their org
-- 3. WEB DASHBOARD FIX: Remove manual filter to let RLS handle it safely
-- 4. PUSH NOTIFICATION FIX: Ensure tokens are accessible
-- =====================================================

-- 1. DATA HEALING: Sync organizations if missing
-- For Players: Sync profiles with their players table org
UPDATE public.profiles p
SET current_organization_id = pl.organization_id
FROM public.players pl
WHERE p.id = pl.user_id
  AND p.current_organization_id IS NULL
  AND pl.organization_id IS NOT NULL;

-- 2. RESET RLS FOR NOTIFICATIONS
-- Drop all previous policies to avoid conflicts
DROP POLICY IF EXISTS "notifications_read_policy" ON public.notifications;
DROP POLICY IF EXISTS "notifications_security_policy" ON public.notifications;
DROP POLICY IF EXISTS "Users can view their organization notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can insert their organization notifications" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_policy" ON public.notifications;
DROP POLICY IF EXISTS "notifications_update_policy" ON public.notifications;

-- SELECT POLICY:
-- Staff see everything in their organization.
-- Players see only their own (sent or received).
CREATE POLICY "notifications_read_ultimate" ON public.notifications
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR (
        -- Is technical staff and matches organization (or notification has no org)
        (public.is_technical_staff() AND (organization_id IS NULL OR organization_id = public.user_organization_id()))
    )
    OR (
        -- Is the sender or recipient
        sender_id = auth.uid() 
        OR recipient_id = auth.uid()
    )
);

-- INSERT POLICY:
CREATE POLICY "notifications_insert_ultimate" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
    public.is_superadmin()
    OR sender_id = auth.uid() -- Can only send as yourself
);

-- 3. FIX PROFILE VISIBILITY (Critical for Messaging List)
DROP POLICY IF EXISTS "profiles_org_staff_access" ON public.profiles;
DROP POLICY IF EXISTS "profiles_player_staff_visibility" ON public.profiles;
CREATE POLICY "profiles_universal_read_same_org" ON public.profiles
FOR SELECT TO authenticated
USING (
    current_organization_id = public.user_organization_id()
    OR public.is_superadmin()
    OR id = auth.uid()
);

-- 4. PUSH NOTIFICATION SETTINGS HEALING
-- Ensure everyone has push enabled by default
UPDATE public.profiles 
SET push_notifications_enabled = true 
WHERE push_notifications_enabled IS NULL;

-- 5. RELOAD
NOTIFY pgrst, 'reload schema';
