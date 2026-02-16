-- RESTORE SECURE HYDRATION RLS
-- This migration replaces the 'Emergency Full Access' with a secure, organization-aware policy.

-- 1. Remove the emergency wide-open policy
DROP POLICY IF EXISTS "Emergency Full Access" ON public.hydration_logs;

-- 2. Create the secure Staff policy (Owner, Admin, Nutritionist, Doctor)
CREATE POLICY "Staff secure management of hydration logs"
ON public.hydration_logs FOR ALL
TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
    OR (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
    OR (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
);

-- 3. Policy for players to view their OWN logs (important for the mobile app)
CREATE POLICY "Players can view their own hydration logs"
ON public.hydration_logs FOR SELECT
TO authenticated
USING (
    player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
);

-- 4. Ensure organization_id is never NULL using the previously created trigger
-- (The trigger tr_sync_hydration_org is already in place and robust)
