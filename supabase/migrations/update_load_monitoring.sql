-- Migration: update_load_monitoring
-- Description: Add duration/time to rpe_logs and unique constraint to wellness

-- 1. Update RPE LOGS table
ALTER TABLE public.rpe_logs 
ADD COLUMN IF NOT EXISTS session_duration integer DEFAULT 60, -- Duration in minutes
ADD COLUMN IF NOT EXISTS session_time time DEFAULT '10:00:00'; -- Time of session start

-- 2. Add Unique Constraint to Wellness Logs (One per day per player)
-- First, clean up duplicates if any (keeping the latest) - Optional but safe
/* 
DELETE FROM public.wellness_logs a USING (
      SELECT min(ctid) as ctid, player_id, log_date
        FROM public.wellness_logs 
        GROUP BY player_id, log_date HAVING COUNT(*) > 1
      ) b
      WHERE a.player_id = b.player_id 
      AND a.log_date = b.log_date 
      AND a.ctid <> b.ctid;
*/

-- Now add constraint
ALTER TABLE public.wellness_logs 
ADD CONSTRAINT wellness_logs_player_date_key UNIQUE (player_id, log_date);

-- Comment: User must run this manually in Supabase SQL Editor
