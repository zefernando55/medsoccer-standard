-- =====================================================================
-- 🛡️ SECURITY FIX: RLS UNBLOCK FOR ADMINS (WELLNESS & RPE)
-- Fecha: 2026-03-14
-- Objetivo: Permitir que SuperAdmin y Staff registren Wellness y RPE
-- =====================================================================

-- 1. Redefinir helpers para que sean inclusivos y seguros
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN 
LANGUAGE sql 
STABLE 
SECURITY DEFINER
AS $$
    SELECT role IN (
        'admin', 'owner', 'medico', 'fisio', 'readaptador', 
        'preparador', 'nutricionista', 'analista', 'staff', 'superadmin'
    ) FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

-- 2. Asegurar que am_i_superadmin() funcione bien
CREATE OR REPLACE FUNCTION public.am_i_superadmin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_email text;
    v_role text;
BEGIN
    SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
    IF v_email IN ('zefernando55@gmail.com', 'zefernando55@icloud.com') THEN RETURN TRUE; END IF;
    
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    IF v_role IN ('superadmin', 'admin') THEN RETURN TRUE; END IF;

    RETURN FALSE;
END;
$$;

-- 3. Limpieza de políticas restrictivas en wellness_logs
DROP POLICY IF EXISTS "wellness_insert_own_only" ON public.wellness_logs;
DROP POLICY IF EXISTS "wellness_insert_player" ON public.wellness_logs;
DROP POLICY IF EXISTS "wellness_logs_insert_policy" ON public.wellness_logs;
DROP POLICY IF EXISTS "wellness_select_hardened" ON public.wellness_logs;
DROP POLICY IF EXISTS "wellness_logs_update_policy" ON public.wellness_logs;

CREATE POLICY "wellness_select_v4" ON public.wellness_logs
FOR SELECT TO authenticated
USING (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
);

CREATE POLICY "wellness_insert_v4" ON public.wellness_logs
FOR INSERT TO authenticated
WITH CHECK (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
);

CREATE POLICY "wellness_update_v4" ON public.wellness_logs
FOR UPDATE TO authenticated
USING (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
)
WITH CHECK (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
);

-- 4. Actualizar RPE_LOGS
DROP POLICY IF EXISTS "rpe_logs_select_hardened" ON public.rpe_logs;
DROP POLICY IF EXISTS "rpe_logs_manage_staff" ON public.rpe_logs;
DROP POLICY IF EXISTS "rpe_logs_insert_policy" ON public.rpe_logs;
DROP POLICY IF EXISTS "rpe_logs_update_policy" ON public.rpe_logs;

CREATE POLICY "rpe_logs_select_v4" ON public.rpe_logs
FOR SELECT TO authenticated
USING (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
);

CREATE POLICY "rpe_logs_manage_v4" ON public.rpe_logs
FOR ALL TO authenticated
USING (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
)
WITH CHECK (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
);

-- 5. SESSIONS (Crucial para el UPDATE del RPE desde la web)
DROP POLICY IF EXISTS "sessions_update_policy" ON public.sessions;
DROP POLICY IF EXISTS "sessions_select_policy" ON public.sessions;
DROP POLICY IF EXISTS "Org Select Sessions" ON public.sessions;
DROP POLICY IF EXISTS "Users can view their organization sessions" ON public.sessions;

CREATE POLICY "sessions_select_v4" ON public.sessions
FOR SELECT TO authenticated
USING (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
);

CREATE POLICY "sessions_update_v4" ON public.sessions
FOR UPDATE TO authenticated
USING (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
)
WITH CHECK (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    OR (organization_id = public.get_my_org_id() AND public.is_staff())
);

-- 6. Recarga de esquema
NOTIFY pgrst, 'reload schema';
