-- Add gym_volume column to sessions table
ALTER TABLE public.sessions 
ADD COLUMN IF NOT EXISTS gym_volume INTEGER DEFAULT 0;

-- Update existing sessions if possible (optional, but good for data consistency)
-- This is just a placeholder, as the actual calculation depends on the exercises JSON
-- which is hard to do in pure SQL without a custom function.
