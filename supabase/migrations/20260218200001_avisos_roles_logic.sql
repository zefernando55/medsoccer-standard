-- =====================================================
-- 🛡️ RBAC REFINEMENT: NOTIFICATIONS AND SPECIAL VISIBILITY
-- =====================================================

-- 1. Expanding Notifications Visibility (Avisos)
-- Rule: Players to Fisio -> Readable by ALL Fisios and Doctor
-- Rule: Superadmin/Admin/Owner see all organizational notifications

DROP POLICY IF EXISTS "notifications_select" ON public.notifications;
DROP POLICY IF EXISTS "notifications_select_v2" ON public.notifications;
DROP POLICY IF EXISTS "Detailed Notifications Access" ON public.notifications;

CREATE POLICY "Detailed Notifications Access" ON public.notifications
FOR SELECT TO authenticated
USING (
    -- 1. I am the recipient or the sender
    auth.uid() = recipient_id 
    OR auth.uid() = sender_id
    
    -- 2. I am a Doctor and the recipient is a Fisio or Podologo (of my same org)
    OR (
        public.get_user_role() = 'medico' 
        AND EXISTS (
            SELECT 1 FROM public.profiles recipient 
            WHERE recipient.id = notifications.recipient_id 
            AND recipient.role IN ('fisio', 'podologo')
            AND recipient.current_organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
        )
    )
    
    -- 3. I am a Fisio and the recipient is another Fisio (of my same org)
    OR (
        public.get_user_role() = 'fisio'
        AND EXISTS (
            SELECT 1 FROM public.profiles recipient
            WHERE recipient.id = notifications.recipient_id
            AND recipient.role = 'fisio'
            AND recipient.current_organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
        )
    )
    
    -- 4. Admin/Owner/Superadmin can see all notifications in their organization
    OR (
        public.get_user_role() IN ('admin', 'owner', 'superadmin')
        AND (
            EXISTS (
                SELECT 1 FROM public.profiles p 
                WHERE p.id = notifications.recipient_id 
                AND p.current_organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
            )
            OR EXISTS (
                SELECT 1 FROM public.profiles p 
                WHERE p.id = notifications.sender_id 
                AND p.current_organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
            )
        )
    )
);

-- 2. Notifications Insert Policy Improvement
-- Any technical staff can send notifications. Players can only reply or send to staff.
DROP POLICY IF EXISTS "notifications_insert" ON public.notifications;
DROP POLICY IF EXISTS "Detailed Notifications Insert" ON public.notifications;
CREATE POLICY "Detailed Notifications Insert" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
    -- I am the sender (mandatory check)
    auth.uid() = sender_id
    AND (
        -- Staff can send to anyone in their org
        public.is_technical_staff()
        OR (
            -- Players can only send to technical staff of their org
            public.get_user_role() = 'jugador'
            AND EXISTS (
                SELECT 1 FROM public.profiles recipient
                WHERE recipient.id = notifications.recipient_id
                AND recipient.role != 'jugador'
                AND recipient.current_organization_id = (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid())
            )
        )
    )
);

-- 3. Add audit trail or metadata column if missing (Optional but good practice)
-- Ensure 'profiles' role list is updated in any constraint if exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_role_check') THEN
        ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
    END IF;
END $$;

ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('superadmin', 'admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'podologo', 'jugador'));

-- REFRESH SCHEMA
NOTIFY pgrst, 'reload schema';
