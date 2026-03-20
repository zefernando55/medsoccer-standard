-- Add completed_items and team_id to nutrition_intake_logs
ALTER TABLE public.nutrition_intake_logs 
ADD COLUMN IF NOT EXISTS completed_item_ids UUID[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL;

-- Index for better performance when querying by item
CREATE INDEX IF NOT EXISTS idx_nutrition_intake_logs_items 
ON public.nutrition_intake_logs USING GIN(completed_item_ids);

-- Index for team filtering
CREATE INDEX IF NOT EXISTS idx_nutrition_intake_logs_team 
ON public.nutrition_intake_logs(team_id);
