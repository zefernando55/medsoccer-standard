-- Add recovery fields to injuries table
DO $$
BEGIN
    -- Medical Discharge
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'medical_discharge_date') THEN
        ALTER TABLE public.injuries ADD COLUMN medical_discharge_date DATE;
    END IF;

    -- Sport Discharge
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'sport_discharge_date') THEN
        ALTER TABLE public.injuries ADD COLUMN sport_discharge_date DATE;
    END IF;

    -- Competitive Discharge
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'competitive_discharge_date') THEN
        ALTER TABLE public.injuries ADD COLUMN competitive_discharge_date DATE;
    END IF;

    -- Recovery Criteria (JSONB)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'recovery_criteria') THEN
        ALTER TABLE public.injuries ADD COLUMN recovery_criteria JSONB DEFAULT '{"medical": [], "sport": [], "competitive": []}'::jsonb;
    END IF;
END $$;
