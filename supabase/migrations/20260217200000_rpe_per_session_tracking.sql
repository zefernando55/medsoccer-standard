-- Migration: Add session_id reference to rpe_logs and ensure proper tracking
-- Date: 2026-02-17
-- Description: Ensures rpe_logs can track individual sessions and allows for session-specific RPE

DO $$
BEGIN
    -- Ensure session_id column exists in rpe_logs
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'rpe_logs' AND column_name = 'session_id'
    ) THEN
        ALTER TABLE public.rpe_logs 
        ADD COLUMN session_id UUID REFERENCES public.calendar_events(id) ON DELETE SET NULL;
        
        CREATE INDEX IF NOT EXISTS idx_rpe_logs_session_id ON public.rpe_logs(session_id);
    END IF;

    -- Ensure we have updated_at for tracking changes
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'rpe_logs' AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE public.rpe_logs 
        ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;

    -- Create or replace trigger to update updated_at
    CREATE OR REPLACE FUNCTION update_rpe_logs_updated_at()
    RETURNS TRIGGER AS $func$
    BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
    END;
    $func$ LANGUAGE plpgsql;

    DROP TRIGGER IF EXISTS set_rpe_logs_updated_at ON public.rpe_logs;
    CREATE TRIGGER set_rpe_logs_updated_at
        BEFORE UPDATE ON public.rpe_logs
        FOR EACH ROW
        EXECUTE FUNCTION update_rpe_logs_updated_at();

    -- Add unique constraint to prevent duplicate RPE for same session
    -- (but allow multiple RPE entries per player per day for different sessions)
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'rpe_logs_session_unique'
    ) THEN
        -- First, clean up any duplicates
        DELETE FROM public.rpe_logs a USING public.rpe_logs b
        WHERE a.id < b.id 
        AND a.session_id IS NOT NULL 
        AND a.session_id = b.session_id
        AND a.player_id = b.player_id;

        -- Then add the constraint
        ALTER TABLE public.rpe_logs
        ADD CONSTRAINT rpe_logs_session_unique 
        UNIQUE NULLS NOT DISTINCT (player_id, session_id);
    END IF;

END $$;

-- Add comment for documentation
COMMENT ON COLUMN public.rpe_logs.session_id IS 'Reference to specific calendar_event (session) for this RPE entry';
COMMENT ON CONSTRAINT rpe_logs_session_unique ON public.rpe_logs IS 'Ensures one RPE entry per player per session';
