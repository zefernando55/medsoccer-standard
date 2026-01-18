-- FIX: RPE Logs Table schema
-- 1. Adjust check constraint to allow 0 (Rest/None)
ALTER TABLE public.rpe_logs DROP CONSTRAINT IF EXISTS rpe_logs_rpe_value_check;
ALTER TABLE public.rpe_logs ADD CONSTRAINT rpe_logs_rpe_value_check CHECK (rpe_value BETWEEN 0 AND 10);

-- 2. Add session_id to link with calendar_events if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'rpe_logs' AND column_name = 'session_id') THEN
        ALTER TABLE public.rpe_logs ADD COLUMN session_id UUID REFERENCES public.calendar_events(id) ON DELETE SET NULL;
    END IF;
END $$;
