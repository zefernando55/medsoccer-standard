-- Add monthly_salary to players table
ALTER TABLE players 
ADD COLUMN IF NOT EXISTS monthly_salary numeric DEFAULT 0;

-- Update RLS policies to ensure only authorized roles can view/edit salary if needed
-- For now, existing RLS on 'players' usually allows read for team/staff and write for admin/fisio.
-- This fits the requirement.
