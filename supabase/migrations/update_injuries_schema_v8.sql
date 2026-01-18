-- Migration to add recurrence and surface fields to Injuries
DO $$
BEGIN
    -- 1. recurrence (Boolean: Si/No)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'recurrence') THEN
        ALTER TABLE public.injuries ADD COLUMN recurrence BOOLEAN DEFAULT false;
    END IF;

    -- 2. surface (Text: Natural, Artificial, etc.)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'surface') THEN
        ALTER TABLE public.injuries ADD COLUMN surface TEXT;
    END IF;
END $$;
