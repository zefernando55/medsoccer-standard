-- Migration to support pre-club injury history
DO $$
BEGIN
    -- 1. is_external (Boolean: True if injury happened before joining the club or outside professional monitoring)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'is_external') THEN
        ALTER TABLE public.injuries ADD COLUMN is_external BOOLEAN DEFAULT false;
    END IF;

    -- 2. external_days_off (Integer: Manual recording of days off for historical injuries)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'external_days_off') THEN
        ALTER TABLE public.injuries ADD COLUMN external_days_off INTEGER;
    END IF;
END $$;
