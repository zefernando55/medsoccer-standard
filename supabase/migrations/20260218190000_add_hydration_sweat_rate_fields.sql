-- Adds advanced hydration metrics for sweat rate calculation
ALTER TABLE public.hydration_logs 
  ADD COLUMN IF NOT EXISTS urine_output DECIMAL(5,2),
  ADD COLUMN IF NOT EXISTS training_duration DECIMAL(5,2),
  ADD COLUMN IF NOT EXISTS sweat_rate DECIMAL(5,2),
  ADD COLUMN IF NOT EXISTS fluid_intake_l DECIMAL(5,2);

-- Update RLS policies if needed (they usually cover all columns, but good to check)
-- Existing policies are based on organization_id, so new columns are automatically covered.
