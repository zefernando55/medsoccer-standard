-- =====================================================
-- 🛠️ EMERGENCY REPAIR: NOTIFICATIONS & DATA INTEGRITY
-- =====================================================
-- 1. HEAL DATA: Assign organization_id to notifications that don't have it
-- 2. FIX RLS: Make isolation robust but allow historical data
-- 3. ENSURE PERMISSIONS: Allow players to see staff in their org
-- =====================================================

-- 1. DATA HEALING (Backfill organization_id)
-- First, try to get it from the sender's profile
UPDATE public.notifications n
SET organization_id = p.current_organization_id
FROM public.profiles p
WHERE n.organization_id IS NULL
  AND n.sender_id = p.id
  AND p.current_organization_id IS NOT NULL;

-- Second, try to get it from the recipient's profile
UPDATE public.notifications n
SET organization_id = p.current_organization_id
FROM public.profiles p
WHERE n.organization_id IS NULL
  AND n.recipient_id = p.id
  AND p.current_organization_id IS NOT NULL;

-- 2. ROBUST RLS POLICIES FOR NOTIFICATIONS
DROP POLICY IF EXISTS "notifications_security_policy" ON public.notifications;
DROP POLICY IF EXISTS "Users can view their organization notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can insert their organization notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their organization notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can delete their organization notifications" ON public.notifications;

-- SELECT: Allow if member of org (or historical null) AND (sender/recipient OR staff)
CREATE POLICY "notifications_read_policy" ON public.notifications
FOR SELECT TO authenticated
USING (
    (organization_id IS NULL OR organization_id = public.user_organization_id())
    AND (
        sender_id = auth.uid() 
        OR recipient_id = auth.uid()
        OR public.is_technical_staff()
    )
);

-- INSERT: Must belong to user's organization
CREATE POLICY "notifications_insert_policy" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
    organization_id = public.user_organization_id()
    OR 
    (organization_id IS NULL AND public.user_organization_id() IS NULL)
);

-- UPDATE: Only sender or recipient can update status (read_at, etc)
CREATE POLICY "notifications_update_policy" ON public.notifications
FOR UPDATE TO authenticated
USING (
    sender_id = auth.uid() 
    OR recipient_id = auth.uid()
)
WITH CHECK (
    sender_id = auth.uid() 
    OR recipient_id = auth.uid()
);

-- 3. STAFF VISIBILITY FOR MESSAGING (Fix for mobile app)
-- Ensure players can see staff profiles to send messages
DROP POLICY IF EXISTS "profiles_player_staff_visibility" ON public.profiles;
CREATE POLICY "profiles_player_staff_visibility" ON public.profiles
FOR SELECT TO authenticated
USING (
    current_organization_id = public.user_organization_id()
    AND role IN ('admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'analista', 'staff', 'entrenador')
);

-- 4. PLAYER VISIBILITY (Explicit isolation)
DROP POLICY IF EXISTS "players_org_isolation" ON public.players;
CREATE POLICY "players_org_isolation" ON public.players
FOR SELECT TO authenticated
USING (
    organization_id = public.user_organization_id()
);

-- 5. REFRESH
NOTIFY pgrst, 'reload schema';
