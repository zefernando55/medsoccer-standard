-- Ensure injuries table has all necessary columns for the Detail View
DO $$
BEGIN
    -- Description (Observaciones)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'description') THEN
        ALTER TABLE public.injuries ADD COLUMN description TEXT;
    END IF;

    -- Mechanism
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'mechanism') THEN
        ALTER TABLE public.injuries ADD COLUMN mechanism TEXT;
    END IF;

    -- Treatment Plan
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'treatment_plan') THEN
        ALTER TABLE public.injuries ADD COLUMN treatment_plan TEXT;
    END IF;

     -- Expected Recovery
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'expected_recovery_date') THEN
        ALTER TABLE public.injuries ADD COLUMN expected_recovery_date DATE;
    END IF;

    -- Actual Recovery
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'actual_recovery_date') THEN
        ALTER TABLE public.injuries ADD COLUMN actual_recovery_date DATE;
    END IF;

    -- Body Zone Point (Re-verify)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'body_zone_point') THEN
        ALTER TABLE public.injuries ADD COLUMN body_zone_point VARCHAR(50);
    END IF;
END $$;
