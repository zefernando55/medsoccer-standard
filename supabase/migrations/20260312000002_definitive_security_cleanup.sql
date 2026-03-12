-- =====================================================================
-- LIMPIEZA DEFINITIVA DE SEGURIDAD: ELIMINAR TODAS LAS POLÍTICAS
-- CON EMAIL HARDCODEADO Y REEMPLAZAR CON CONTROL POR ROL
-- =====================================================================
-- Fecha: 2026-03-12
-- Origen del problema: migraciones de emergencia creadas durante
-- depuración (20260213001000_unblock_superadmin_god_mode.sql y
-- 20260213001100_emergency_bypass.sql) dejaron políticas con emails
-- directamente en las condiciones USING de RLS.
--
-- ESTE SCRIPT ES SEGURO: no elimina datos, solo recrea políticas.
-- Tu acceso como superadmin se mantiene igual (vía rol, no email).
-- =====================================================================

-- ─────────────────────────────────────────────────────────────────────
-- PASO 1: Eliminar TODAS las políticas con email hardcodeado
-- ─────────────────────────────────────────────────────────────────────

-- 1A. Políticas "Email Bypass" (de 20260213001000)
DO $$
DECLARE
    tables text[] := ARRAY[
        'profiles', 'organizations', 'organization_members',
        'players', 'injuries', 'treatments', 'sessions',
        'exercises', 'wellness_logs', 'rpe_logs', 'incidents', 'staff'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = t AND table_schema = 'public') THEN
            EXECUTE format('DROP POLICY IF EXISTS "Email Bypass %I" ON public.%I;', t, t);
            RAISE NOTICE '✅ Eliminada "Email Bypass %" en tabla %', t, t;
        END IF;
    END LOOP;
END $$;

-- 1B. Políticas "Emergency Access" (de 20260213001100)
DO $$
DECLARE
    tables text[] := ARRAY[
        'players', 'injuries', 'treatments', 'sessions',
        'exercises', 'wellness_logs', 'rpe_logs', 'incidents'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = t AND table_schema = 'public') THEN
            EXECUTE format('DROP POLICY IF EXISTS "Emergency Access %I" ON public.%I;', t, t);
            RAISE NOTICE '✅ Eliminada "Emergency Access %" en tabla %', t, t;
        END IF;
    END LOOP;
END $$;

-- 1C. Política específica en organizations con email en condición mixta
DROP POLICY IF EXISTS "Superadmin and Owners Can Update Organizations" ON public.organizations;

-- ─────────────────────────────────────────────────────────────────────
-- PASO 2: Reemplazar función am_i_superadmin (sin email hardcodeado)
-- ─────────────────────────────────────────────────────────────────────
-- La versión antigua de esta función usaba el email como bypass.
-- La nueva versión usa SOLO el rol del perfil.

CREATE OR REPLACE FUNCTION public.am_i_superadmin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE -- Importante: permite que Postgres cachee el resultado por query
AS $$
BEGIN
    -- Autorización basada ÚNICAMENTE en el rol del perfil
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid()
          AND role = 'superadmin'
    );
END;
$$;

-- ─────────────────────────────────────────────────────────────────────
-- PASO 3: Recrear las políticas de superadmin de forma segura
-- Usamos am_i_superadmin() que ya no contiene emails
-- ─────────────────────────────────────────────────────────────────────

DO $$
DECLARE
    tables text[] := ARRAY[
        'players', 'injuries', 'treatments', 'sessions',
        'exercises', 'wellness_logs', 'rpe_logs', 'incidents', 'staff'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = t AND table_schema = 'public') THEN
            -- Eliminar la política "God Mode" antigua (que dependía de am_i_superadmin con email)
            EXECUTE format('DROP POLICY IF EXISTS "Superadmin God Mode %I" ON public.%I;', t, t);
            -- Eliminar el "Superadmin access" de la migración anterior
            EXECUTE format('DROP POLICY IF EXISTS "Superadmin access %I" ON public.%I;', t, t);

            -- Crear política LIMPIA basada solo en rol
            EXECUTE format($sql$
                CREATE POLICY "Superadmin full access %I" ON public.%I
                FOR ALL
                TO authenticated
                USING (public.am_i_superadmin())
                WITH CHECK (public.am_i_superadmin());
            $sql$, t, t);

            RAISE NOTICE '✅ Política segura creada para tabla: %', t;
        END IF;
    END LOOP;
END $$;

-- PASO 3B: Política de organizations (la que tenía el email en condición mixta)
DROP POLICY IF EXISTS "Superadmin God Mode organizations" ON public.organizations;
DROP POLICY IF EXISTS "Superadmin access organizations" ON public.organizations;
DROP POLICY IF EXISTS "Superadmin full access organizations" ON public.organizations;

CREATE POLICY "Superadmin full access organizations" ON public.organizations
FOR ALL
TO authenticated
USING (public.am_i_superadmin())
WITH CHECK (public.am_i_superadmin());

-- Política para owners/admins de su propia organización (sin email)
DROP POLICY IF EXISTS "Owners and admins update own org" ON public.organizations;
CREATE POLICY "Owners and admins update own org" ON public.organizations
FOR UPDATE
TO authenticated
USING (
    auth.uid() IN (
        SELECT user_id FROM public.organization_members
        WHERE organization_id = organizations.id
          AND role IN ('owner', 'admin')
    )
)
WITH CHECK (
    auth.uid() IN (
        SELECT user_id FROM public.organization_members
        WHERE organization_id = organizations.id
          AND role IN ('owner', 'admin')
    )
);

-- PASO 3C: organization_members
DROP POLICY IF EXISTS "Superadmin God Mode organization_members" ON public.organization_members;
DROP POLICY IF EXISTS "Superadmin access organization_members" ON public.organization_members;
DROP POLICY IF EXISTS "Superadmin full access organization_members" ON public.organization_members;

CREATE POLICY "Superadmin full access organization_members" ON public.organization_members
FOR ALL
TO authenticated
USING (public.am_i_superadmin())
WITH CHECK (public.am_i_superadmin());

-- ─────────────────────────────────────────────────────────────────────
-- PASO 4: Verificación final
-- ─────────────────────────────────────────────────────────────────────
-- Ejecuta esta query DESPUÉS del script. Resultado esperado: 0 filas.

SELECT
    tablename,
    policyname,
    qual
FROM pg_policies
WHERE schemaname = 'public'
  AND (
    qual LIKE '%@gmail%'
    OR qual LIKE '%@icloud%'
    OR with_check LIKE '%@gmail%'
    OR with_check LIKE '%@icloud%'
  );

-- Si ves 0 filas: ✅ LIMPIO
-- Si ves filas:   ❌ Hay políticas adicionales que no cubrí — envíame el resultado
