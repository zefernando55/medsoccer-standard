-- =====================================================
-- 🛡️ SECURITY PATCH: FIX MULTI-TENANT ISOLATION
-- =====================================================
-- 1. Drop old "Public" policies that might still exist from base schema
-- 2. Allow players to see staff in their organization for messaging
-- 3. Ensure all relevant tables have organization-scoped SELECT policies
-- =====================================================

-- 1. Cleanup Old Loose Policies
DROP POLICY IF EXISTS "Public profiles access" ON public.profiles;
DROP POLICY IF EXISTS "Public players access" ON public.players;
DROP POLICY IF EXISTS "Public staff access" ON public.staff;
DROP POLICY IF EXISTS "Public injuries access" ON public.injuries;

-- 2. Fix Profile Visibility for Players
-- Players need to see staff profiles in their organization to send them messages.
DROP POLICY IF EXISTS "profiles_player_staff_visibility" ON public.profiles;
CREATE POLICY "profiles_player_staff_visibility" ON public.profiles
FOR SELECT TO authenticated
USING (
    current_organization_id = public.user_organization_id()
    AND role IN ('admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'analista', 'staff')
);

-- 3. Double Check Players Table Isolation
-- Staff can see all players in their org, players can see only themselves.
-- Wait, the current policy "Users can view their organization players" is already (organization_id = public.user_organization_id())
-- But maybe we want to be more specific.
DROP POLICY IF EXISTS "Users can view their organization players" ON public.players;
CREATE POLICY "players_org_isolation" ON public.players
FOR SELECT TO authenticated
USING (
    organization_id = public.user_organization_id()
    AND (
        public.is_technical_staff() 
        OR user_id = auth.uid()
    )
);

-- 4. Fix Notifications Isolation
-- A user should ONLY see notifications where they are the sender, recipient, OR if they are staff in the organization.
DROP POLICY IF EXISTS "Users can view their organization notifications" ON public.notifications;
CREATE POLICY "notifications_security_policy" ON public.notifications
FOR SELECT TO authenticated
USING (
    organization_id = public.user_organization_id()
    AND (
        sender_id = auth.uid() 
        OR recipient_id = auth.uid()
        OR public.is_technical_staff()
    )
);

-- 5. Ensure organization_id is indexed on notifications for performance
CREATE INDEX IF NOT EXISTS idx_notifications_org_id ON public.notifications(organization_id);

-- 6. Refresh
NOTIFY pgrst, 'reload schema';
