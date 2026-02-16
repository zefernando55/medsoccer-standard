-- Add unique constraint to hydration_logs to support upsert via player_id and date
ALTER TABLE public.hydration_logs 
ADD CONSTRAINT hydration_logs_player_date_unique UNIQUE (player_id, date);
