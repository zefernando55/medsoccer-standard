-- Add start_time to external_load
ALTER TABLE public.external_load ADD COLUMN IF NOT EXISTS start_time TIME;

-- Optional: Update the unique constraint to include start_time to avoid duplicates
-- We first need to drop the old one
ALTER TABLE public.external_load DROP CONSTRAINT IF EXISTS external_load_player_date_type_key;

-- Create a new one that is more specific. Using (player_id, date, start_time) is better.
-- But start_time might be null for old records.
-- Let's use (player_id, date, session_type, start_time)
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'external_load_player_date_time_key') THEN
        ALTER TABLE public.external_load ADD CONSTRAINT external_load_player_date_time_key UNIQUE (player_id, date, start_time);
    END IF;
END $$;
