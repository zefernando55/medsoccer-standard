-- Integrations and Mapping Tables
-- This allows connecting with external APIs (Catapult, VALD) and mapping player IDs.

-- 1. Platform Integrations Configuration
CREATE TABLE IF NOT EXISTS public.platform_integrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    platform_name TEXT NOT NULL UNIQUE, -- 'catapult', 'vald'
    is_enabled BOOLEAN DEFAULT FALSE,
    api_key TEXT,
    api_secret TEXT,
    client_id TEXT,
    base_url TEXT,
    last_sync_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Player External Mapping
-- Maps internal player_id to IDs in other platforms
CREATE TABLE IF NOT EXISTS public.player_external_mapping (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE NOT NULL,
    platform_name TEXT NOT NULL, -- 'catapult', 'vald'
    external_id TEXT NOT NULL,
    external_name TEXT, -- Optional: name as it appears in the external platform
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(player_id, platform_name),
    UNIQUE(platform_name, external_id)
);

-- Enable RLS
ALTER TABLE public.platform_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_external_mapping ENABLE ROW LEVEL SECURITY;

-- Policies (Only admins/preparadores can manage integrations)
DROP POLICY IF EXISTS "Admins can manage integrations" ON public.platform_integrations;
DROP POLICY IF EXISTS "Admins can manage player mapping" ON public.player_external_mapping;

CREATE POLICY "Admins can manage integrations" ON public.platform_integrations 
    FOR ALL TO authenticated USING (true); -- Simplified for now, can be restricted by role later

CREATE POLICY "Admins can manage player mapping" ON public.player_external_mapping 
    FOR ALL TO authenticated USING (true);
