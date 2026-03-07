-- Add group_id to link supplements assigned to multiple players at once
ALTER TABLE public.nutrition_supplements ADD COLUMN IF NOT EXISTS group_id UUID;

-- Function to help backfill group_id for existing ones if needed (optional)
-- We will just use it for new ones.
