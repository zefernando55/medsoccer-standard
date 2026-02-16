-- =====================================================
-- SCHEMA COMPLETION: Fix missing columns in players table
-- =====================================================

DO $$
BEGIN
    -- 1. Add missing columns to players
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'players') THEN
        ALTER TABLE public.players ADD COLUMN IF NOT EXISTS "number" INTEGER;
        ALTER TABLE public.players ADD COLUMN IF NOT EXISTS "position" TEXT;
        ALTER TABLE public.players ADD COLUMN IF NOT EXISTS "monthly_salary" NUMERIC DEFAULT 0;
    END IF;
END $$;

-- 2. Ensure Superadmin check is robust for the iCloud user
-- (Re-verify because if this fails, Organization selector fails)
CREATE OR REPLACE FUNCTION public.am_i_superadmin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_email text;
    v_role text;
BEGIN
    -- Try to get email from auth.jwt() if auth.users is restricted
    v_email := auth.jwt() ->> 'email';
    
    IF v_email IS NULL THEN
        SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
    END IF;

    -- Check Both Superadmin Emails
    IF v_email IN ('zefernando55@gmail.com', 'zefernando55@icloud.com') THEN
        RETURN TRUE;
    END IF;

    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    IF v_role IN ('superadmin', 'admin') THEN
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$;
