-- =====================================================
-- 🛡️ ADDITIONAL SECURITY HARDENING: MISSING RLS
-- =====================================================
-- Detects and fixes tables that were created without RLS enabled.
-- Focus: notification_logs (reported by Supabase Advisor)
-- =====================================================

-- 1. Enable RLS for notification_logs
ALTER TABLE IF EXISTS public.notification_logs ENABLE ROW LEVEL SECURITY;

-- 2. Define Privacy Policy for notification_logs
-- Only superadmins and technical staff of the corresponding organization should see these logs.
-- Note: recipient_id in notification_logs is a UUID of a profile.
DROP POLICY IF EXISTS "Technical Staff can view notification logs" ON public.notification_logs;
CREATE POLICY "Technical Staff can view notification logs" ON public.notification_logs
FOR SELECT TO authenticated
USING (
    public.is_superadmin()
    OR (
        recipient_id IN (
            SELECT id FROM public.profiles 
            WHERE current_organization_id = public.user_organization_id()
        )
        AND public.is_technical_staff()
    )
);

-- 3. Proactive sweep: Ensure ALL tables in public schema have RLS enabled
-- This avoids future security warnings from Supabase advisor.
DO $$
DECLARE
    v_table RECORD;
BEGIN
    FOR v_table IN 
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
          AND table_type = 'BASE TABLE'
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table.table_name);
    END LOOP;
END $$;

-- 4. Refresh schema
NOTIFY pgrst, 'reload schema';
