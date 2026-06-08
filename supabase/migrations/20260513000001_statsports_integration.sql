-- ============================================================
-- STATSports GPS Integration - Schema & RLS
-- ============================================================
-- Prepara el sistema para soportar STATSports Pro Series API.
-- NO inserta credenciales (se configuran desde la UI de administración).
-- Compatible con arquitectura multi-tenant (platform + organization_id).
-- ============================================================

-- 1. Asegurarse de que la columna organization_id existe en integrations_config
--    (puede que ya exista si la migración 20260207000001 se aplicó primero)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'integrations_config'
        AND column_name = 'organization_id'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.integrations_config
        ADD COLUMN organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- 2. Asegurarse de que el constraint multi-tenant (platform, organization_id) existe
--    Eliminar el constraint antiguo de solo platform si todavía existe
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'integrations_config_platform_key'
        AND table_name = 'integrations_config'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.integrations_config 
        DROP CONSTRAINT integrations_config_platform_key;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'integrations_config_platform_org_unique'
        AND table_name = 'integrations_config'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.integrations_config 
        ADD CONSTRAINT integrations_config_platform_org_unique 
        UNIQUE (platform, organization_id);
    END IF;
END $$;

-- 3. Asegurarse de que la columna organization_id existe en player_external_mapping
--    (necesaria para filtrar mapeos por organización en la UI)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'player_external_mapping'
        AND column_name = 'organization_id'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.player_external_mapping
        ADD COLUMN organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- 4. RLS: Permitir que los admins de cada organización gestionen 
--    su propia configuración de integración
DROP POLICY IF EXISTS "Enable all for admins" ON public.integrations_config;
CREATE POLICY "Enable all for admins" ON public.integrations_config
    FOR ALL TO authenticated
    USING (
        -- Superadmin: acceso total
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('superadmin', 'admin', 'medico')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('superadmin', 'admin', 'medico')
        )
    );

-- 5. RLS: Asegurar que los admins pueden gestionar player_external_mapping
DROP POLICY IF EXISTS "Admins can manage player mapping" ON public.player_external_mapping;
CREATE POLICY "Admins can manage player mapping" ON public.player_external_mapping
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('superadmin', 'admin', 'medico')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('superadmin', 'admin', 'medico')
        )
    );

-- ============================================================
-- 6. GRANTs explícitos (requerido por Supabase a partir de Oct 30, 2026)
--    Para que supabase-js / PostgREST puedan acceder a estas tablas.
--    Las políticas RLS controlan QUÉ datos ve cada usuario.
-- ============================================================

-- integrations_config: solo roles autenticados (RLS restringe a admins)
GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.integrations_config
    TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.integrations_config
    TO service_role;

-- player_external_mapping: solo roles autenticados (RLS restringe a admins)
GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.player_external_mapping
    TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.player_external_mapping
    TO service_role;

-- ============================================================
-- NOTAS PARA EL ADMINISTRADOR:
-- Las credenciales de STATSports (API Key) se configuran desde
-- la interfaz de administración en:
--   Configuración → Integraciones → Tarjeta "STATSports GPS"
--
-- NO es necesario insertar ninguna credencial manualmente en SQL.
-- ============================================================
