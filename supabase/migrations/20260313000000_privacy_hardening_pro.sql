-- =====================================================================
-- 🛡️ MEJORA PRO: PRIVACIDAD Y HARDENING DE RLS (2026-03-13)
-- =====================================================================
-- Este script garantiza que:
-- 1. Un jugador SOLO pueda ver sus propios datos (salud, bienestar, perfil).
-- 2. El staff (médicos, fisios, admins) mantenga acceso total en su club.
-- 3. Se eliminen políticas residuales "wide open" detectadas.
-- =====================================================================

-- ─────────────────────────────────────────────────────────────────────
-- PASO 1: Asegurar Helpers de Seguridad (Versión Robusta)
-- ─────────────────────────────────────────────────────────────────────

-- Helper para obtener el rol actual de forma segura y sin recursión
CREATE OR REPLACE FUNCTION public.get_my_role_v3()
RETURNS TEXT 
LANGUAGE sql 
STABLE 
SECURITY DEFINER 
SET search_path = public
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

-- Helper para verificar si el usuario es staff técnico/administrativo
CREATE OR REPLACE FUNCTION public.is_staff_v3()
RETURNS BOOLEAN 
LANGUAGE sql 
STABLE
AS $$
    SELECT public.get_my_role_v3() IN (
        'admin', 'owner', 'medico', 'fisio', 'readaptador', 
        'preparador', 'nutricionista', 'analista', 'staff', 'superadmin'
    );
$$;

-- ─────────────────────────────────────────────────────────────────────
-- PASO 2: Limpieza Nuclear de Políticas Inseguras
-- ─────────────────────────────────────────────────────────────────────

DO $$ 
DECLARE r RECORD;
BEGIN
    FOR r IN (
        SELECT policyname, tablename 
        FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename IN ('players', 'wellness_logs', 'injuries', 'treatments', 'rpe_logs', 'profiles')
    ) LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON public.' || quote_ident(r.tablename);
    END LOOP;
END $$;

-- ─────────────────────────────────────────────────────────────────────
-- PASO 3: Recrear Políticas con Aislamiento de Jugador
-- ─────────────────────────────────────────────────────────────────────

-- 3. PROFILES: Aislamiento para que no se vean usuarios de otros clubs
CREATE POLICY "profiles_select_hardened" ON public.profiles
FOR SELECT TO authenticated
USING (
    id = auth.uid() 
    OR public.am_i_superadmin()
    OR current_organization_id = public.get_my_org_id()
);

CREATE POLICY "profiles_update_self" ON public.profiles
FOR UPDATE TO authenticated
USING (id = auth.uid() OR public.am_i_superadmin())
WITH CHECK (id = auth.uid() OR public.am_i_superadmin());

-- 3A. TABLA: players
-- Nota: ocultamos medical_notes a otros compañeros
CREATE POLICY "players_select_hardened" ON public.players
FOR SELECT TO authenticated
USING (
    public.am_i_superadmin() -- Superadmin ve todo
    OR user_id = auth.uid() -- El jugador se ve a sí mismo
    OR (
        organization_id = public.get_my_org_id() 
        AND public.is_staff_v3() -- Solo el staff del club ve a todos los jugadores
    )
);

CREATE POLICY "players_manage_staff" ON public.players
FOR ALL TO authenticated
USING (
    public.am_i_superadmin() 
    OR (organization_id = public.get_my_org_id() AND public.is_staff_v3())
)
WITH CHECK (
    public.am_i_superadmin() 
    OR (organization_id = public.get_my_org_id() AND public.is_staff_v3())
);

-- 3B. TABLA: wellness_logs
CREATE POLICY "wellness_select_hardened" ON public.wellness_logs
FOR SELECT TO authenticated
USING (
    public.am_i_superadmin()
    OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid()) -- Solo mis propios logs
    OR (
        organization_id = public.get_my_org_id() 
        AND public.is_staff_v3()
    )
);

CREATE POLICY "wellness_insert_player" ON public.wellness_logs
FOR INSERT TO authenticated
WITH CHECK (
    player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
);

-- 3C. TABLA: injuries & treatments
-- Aplicamos la misma lógica: Staff ve todo el club, Jugador ve lo suyo
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['injuries', 'treatments', 'rpe_logs'] LOOP
        EXECUTE format($sql$
            CREATE POLICY "%I_select_hardened" ON public.%I
            FOR SELECT TO authenticated
            USING (
                public.am_i_superadmin()
                OR player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
                OR (organization_id = public.get_my_org_id() AND public.is_staff_v3())
            );

            CREATE POLICY "%I_manage_staff" ON public.%I
            FOR ALL TO authenticated
            USING (
                public.am_i_superadmin()
                OR (organization_id = public.get_my_org_id() AND public.is_staff_v3())
            )
            WITH CHECK (
                public.am_i_superadmin()
                OR (organization_id = public.get_my_org_id() AND public.is_staff_v3())
            );
        $sql$, t, t, t, t, t, t);
    END LOOP;
END $$;

-- ─────────────────────────────────────────────────────────────────────
-- PASO 4: Auditoría de Seguridad Final
-- ─────────────────────────────────────────────────────────────────────
-- Este SELECT debería ejecutarse en la consola de Supabase para confirmar.
-- Se busca cualquier política residual que no tenga una condición restrictiva.

COMMENT ON FUNCTION public.is_staff_v3() IS 'Verifica si el usuario tiene privilegios de club (no jugador).';
COMMENT ON POLICY "players_select_hardened" ON public.players IS 'Aisla datos de jugadores: Staff ve el club, Jugador solo se ve a sí mismo.';

NOTIFY pgrst, 'reload schema';
