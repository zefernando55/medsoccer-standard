-- Migration to add new fields for Injury Details
-- Step 1: Add new columns if they don't exist

DO $$
BEGIN
    -- 1. mechanism_type (Contacto / No contacto)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'mechanism_type') THEN
        ALTER TABLE injuries ADD COLUMN mechanism_type TEXT;
    END IF;

    -- 2. prognosis (Forecast: 0 days, 1-3 days, etc.) - Replacing 'expected_recovery_date' usage in UI for display, but keeping column for logic if needed
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'prognosis') THEN
        ALTER TABLE injuries ADD COLUMN prognosis TEXT;
    END IF;

    -- 3. activity_type (Activity: Entrenamiento, Partido, etc.)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'activity_type') THEN
        ALTER TABLE injuries ADD COLUMN activity_type TEXT;
    END IF;

END $$;
