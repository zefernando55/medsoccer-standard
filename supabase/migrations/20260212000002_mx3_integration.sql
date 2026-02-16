-- MX3 Hydration Integration Migration
-- Adds support for MX3 data and sets up necessary configurations and permissions.

-- 1. Extend hydration_logs with MX3 specific fields
ALTER TABLE public.hydration_logs
ADD COLUMN IF NOT EXISTS sosm DECIMAL(6,2),
ADD COLUMN IF NOT EXISTS sosm_baseline DECIMAL(6,2),
ADD COLUMN IF NOT EXISTS hydration_status TEXT;

-- 2. Add MX3 to integrations_config (US Server)
INSERT INTO public.integrations_config (platform, credentials, sync_enabled)
VALUES (
    'mx3', 
    '{
        "api_token": "EWkzH_hZ_lTlqkh_oHbxVhmD6BuR453bmbCuSbaWlnk",
        "base_url": "https://api.mx3.app/v1",
        "client_api_url": "https://api.mx3.app/"
    }'::jsonb,
    true
)
ON CONFLICT (platform) DO UPDATE 
SET credentials = EXCLUDED.credentials,
    updated_at = NOW();

-- 3. Update RLS Policies for hydration_logs
-- Ensure Doctor (medico), Nutritionist (nutricionista), Owner and Admin can manage it.
-- Superadmin is covered by system-level bypasses usually, but we ensure roles here have access.

DROP POLICY IF EXISTS "Nutritionists and Adms can manage hydration logs" ON public.hydration_logs;
CREATE POLICY "Nutritionists, Doctors and Admins can manage hydration logs"
ON public.hydration_logs FOR ALL
TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
);

-- Note: The generic view policy already exists and allows all authenticated users in the org to see:
-- CREATE POLICY "Users can view hydration logs in their org" ON public.hydration_logs FOR SELECT ...

-- 4. Ensure Player External Mapping supports MX3
-- (Table already created in 20260122000000_integrations_and_mapping.sql)
-- But let's verify if we need to add a constraint or similar.
-- The existing table has: platform_name TEXT, external_id TEXT. This is perfect for the manual mapping.

-- 5. Additional permissions for integrations_config to include nutricionista
DROP POLICY IF EXISTS "Enable all for admins" ON public.integrations_config;
CREATE POLICY "Enable all for admins, doctors and nutritionists" ON public.integrations_config
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND (profiles.role IN ('admin', 'superadmin', 'owner', 'medico', 'nutricionista'))
        )
    );

-- 6. Update RLS Policies for player_external_mapping
DROP POLICY IF EXISTS "Admins can manage player mapping" ON public.player_external_mapping;
DROP POLICY IF EXISTS "Admins and medical staff can manage player mapping" ON public.player_external_mapping;

CREATE POLICY "Organization access for player mapping"
ON public.player_external_mapping FOR ALL
TO authenticated
USING (
    public.is_superadmin() 
    OR organization_id = public.user_organization_id()
)
WITH CHECK (
    public.is_superadmin() 
    OR organization_id = public.user_organization_id()
);
