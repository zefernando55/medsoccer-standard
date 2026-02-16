-- Fix for hydration logs to support upsert by player and date
-- This is necessary for the MX3 sync to work correctly without duplicates.

-- 1. Ensure a unique constraint exists for player_id and date
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'hydration_logs_player_id_date_key'
    ) THEN
        ALTER TABLE public.hydration_logs 
        ADD CONSTRAINT hydration_logs_player_id_date_key UNIQUE (player_id, date);
    END IF;
END $$;

-- 2. Add some indexes to speed up the sync lookups
CREATE INDEX IF NOT EXISTS idx_hydration_logs_player_date ON public.hydration_logs(player_id, date);
CREATE INDEX IF NOT EXISTS idx_player_external_mapping_platform_ext ON public.player_external_mapping(platform_name, external_id);
