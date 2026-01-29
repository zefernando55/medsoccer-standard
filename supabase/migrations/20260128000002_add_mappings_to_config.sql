
-- Add mappings column to integrations_config
ALTER TABLE public.integrations_config ADD COLUMN IF NOT EXISTS mappings JSONB DEFAULT '{}'::jsonB;
