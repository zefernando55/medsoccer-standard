-- =====================================================================
-- PARCHE DE SEGURIDAD: ELIMINAR EMAIL HARDCODEADO DE POLÍTICAS RLS
-- =====================================================================
-- Fecha: 2026-03-12
-- Razón: La política "Superadmin access" en tablas médicas críticas
--        usaba un email hardcodeado como condición de bypass.
--        Esto viola el principio de autorización basada en roles.
--
-- Este script ES SEGURO de ejecutar en producción.
-- Solo recrea las políticas de superadmin usando el rol, sin email.
-- =====================================================================

DO $$
DECLARE
    tables text[] := ARRAY[
        'players',
        'injuries',
        'treatments',
        'sessions',
        'exercises',
        'wellness_logs',
        'rpe_logs',
        'incidents',
        'medical_assessments',
        'nutrition_plans'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_name = t AND table_schema = 'public'
        ) THEN
            -- Eliminar política insegura (con email hardcodeado)
            EXECUTE format(
                'DROP POLICY IF EXISTS "Superadmin access %I" ON public.%I;',
                t, t
            );

            -- Recrear política SEGURA: solo basada en rol superadmin
            EXECUTE format($sql$
                CREATE POLICY "Superadmin access %I" ON public.%I
                FOR ALL
                USING (
                    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'superadmin'
                );
            $sql$, t, t);

            RAISE NOTICE 'Política corregida para tabla: %', t;
        END IF;
    END LOOP;
END $$;

-- ── Fix función admin_add_user_to_org ──────────────────────────────
-- Eliminar el cheque de email hardcodeado dentro de la función también.

CREATE OR REPLACE FUNCTION public.admin_add_user_to_org(
    target_org_id UUID,
    user_email TEXT,
    user_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_target_user_id UUID;
    v_uid UUID;
    v_my_role TEXT;
BEGIN
    v_uid := auth.uid();

    -- Autorización basada SOLO en rol, nunca en email específico
    SELECT role INTO v_my_role FROM public.profiles WHERE id = v_uid;

    IF v_my_role NOT IN ('admin', 'superadmin') THEN
        RAISE EXCEPTION 'Access Denied: Se requiere rol admin o superadmin';
    END IF;

    -- Buscar usuario destino
    SELECT id INTO v_target_user_id FROM auth.users WHERE email = user_email;

    IF v_target_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'User not found');
    END IF;

    BEGIN
        INSERT INTO public.organization_members (organization_id, user_id, role)
        VALUES (target_org_id, v_target_user_id, user_role::public.app_role)
        ON CONFLICT (organization_id, user_id)
        DO UPDATE SET role = EXCLUDED.role;
    EXCEPTION WHEN OTHERS THEN
        INSERT INTO public.organization_members (organization_id, user_id, role)
        VALUES (target_org_id, v_target_user_id, 'owner'::public.app_role)
        ON CONFLICT (organization_id, user_id)
        DO UPDATE SET role = 'owner'::public.app_role;
    END;

    RETURN jsonb_build_object('success', true, 'user_id', v_target_user_id);
END;
$$;

-- ── Verificación post-parche ───────────────────────────────────────
-- Ejecuta esto para confirmar que NO quedan emails en las políticas:
SELECT
    tablename,
    policyname,
    qual
FROM pg_policies
WHERE schemaname = 'public'
  AND qual LIKE '%@%';
-- Resultado esperado: 0 filas (ningún email en las políticas)
