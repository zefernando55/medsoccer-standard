-- API Integrations Configuration
-- Stores credentials for third-party platforms (VALD, Catapult)

CREATE TABLE IF NOT EXISTS public.integrations_config (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    platform TEXT NOT NULL UNIQUE, -- 'vald', 'catapult'
    credentials JSONB NOT NULL,    -- { client_id, client_secret, organization_id, api_token, etc }
    sync_enabled BOOLEAN DEFAULT true,
    last_sync_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.integrations_config ENABLE ROW LEVEL SECURITY;

-- Only admins/medicos should be able to manage credentials
DROP POLICY IF EXISTS "Enable all for admins" ON public.integrations_config;
CREATE POLICY "Enable all for admins" ON public.integrations_config
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND (profiles.role = 'admin' OR profiles.role = 'medico')
        )
    );

-- Log table for sync results
CREATE TABLE IF NOT EXISTS public.integrations_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    platform TEXT NOT NULL,
    status TEXT NOT NULL, -- 'success', 'error'
    message TEXT,
    items_synced INTEGER DEFAULT 0,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.integrations_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read for authenticated users" ON public.integrations_logs;
CREATE POLICY "Enable read for authenticated users" ON public.integrations_logs
    FOR SELECT TO authenticated USING (true);
