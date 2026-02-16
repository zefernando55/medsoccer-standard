-- Prevent future duplicates in hydration_logs
-- Add unique constraint on player_id + date

-- First, remove any existing constraint with this name
ALTER TABLE public.hydration_logs 
DROP CONSTRAINT IF EXISTS unique_player_date_hydration;

-- Add the unique constraint
ALTER TABLE public.hydration_logs 
ADD CONSTRAINT unique_player_date_hydration 
UNIQUE (player_id, date);

-- Note: This will prevent inserting duplicate entries
-- The app should use UPSERT (INSERT ... ON CONFLICT) instead
