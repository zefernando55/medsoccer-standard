-- =====================================================
-- 🛡️ ABSOLUTE FINAL RLS - CONSOLIDATED
-- =====================================================
-- This is the ONE AND ONLY migration needed.
-- It drops ALL existing policies on key tables and
-- recreates only what's needed, cleanly.
-- =====================================================

-- ========== STEP 1: NUCLEAR CLEANUP ==========
-- Drop ALL existing policies on notifications, profiles, players
DO $$ 
DECLARE r RECORD;
BEGIN
    FOR r IN (
        SELECT policyname, tablename 
        FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename IN ('profiles', 'players', 'notifications')
    ) LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON public.' || quote_ident(r.tablename);
    END LOOP;
END $$;

-- ========== STEP 2: HELPER FUNCTION ==========
-- This function bypasses RLS to get org_id (prevents recursion)
CREATE OR REPLACE FUNCTION public.get_my_org_id()
RETURNS UUID AS $$
    SELECT current_organization_id 
    FROM public.profiles 
    WHERE id = auth.uid() 
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- ========== STEP 3: PROFILES POLICIES ==========
-- Allow anyone authenticated to read profiles (needed for messaging)
CREATE POLICY "profiles_select" ON public.profiles
FOR SELECT TO authenticated
USING (true);

-- Only self can update
CREATE POLICY "profiles_update" ON public.profiles
FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- ========== STEP 4: PLAYERS POLICIES ==========
-- Players visible within same org or to self
CREATE POLICY "players_select" ON public.players
FOR SELECT TO authenticated
USING (
    user_id = auth.uid()
    OR organization_id = public.get_my_org_id()
);

-- Staff can manage players in their org
CREATE POLICY "players_insert" ON public.players
FOR INSERT TO authenticated
WITH CHECK (
    organization_id = public.get_my_org_id()
);

CREATE POLICY "players_update" ON public.players
FOR UPDATE TO authenticated
USING (
    organization_id = public.get_my_org_id()
);

-- ========== STEP 5: NOTIFICATIONS POLICIES ==========
-- SELECT: I can see notifications where I'm sender, recipient, or in my org
CREATE POLICY "notifications_select" ON public.notifications
FOR SELECT TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
    OR organization_id = public.get_my_org_id()
);

-- INSERT: I can create notifications if I'm the sender 
CREATE POLICY "notifications_insert" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
    sender_id = auth.uid()
);

-- UPDATE: I can update if I'm sender or recipient (mark as read, respond)
CREATE POLICY "notifications_update" ON public.notifications
FOR UPDATE TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
);

-- DELETE: I can soft-delete if I'm sender or recipient
CREATE POLICY "notifications_delete" ON public.notifications
FOR DELETE TO authenticated
USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
);

-- ========== STEP 6: ENSURE RLS IS ENABLED ==========
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ========== STEP 7: HEAL DATA ==========
-- Ensure all notifications have organization_id set
UPDATE public.notifications n
SET organization_id = (
    SELECT current_organization_id 
    FROM public.profiles 
    WHERE id = n.sender_id
    LIMIT 1
)
WHERE n.organization_id IS NULL
AND n.sender_id IS NOT NULL;

-- ========== STEP 8: REFRESH ==========
NOTIFY pgrst, 'reload schema';
