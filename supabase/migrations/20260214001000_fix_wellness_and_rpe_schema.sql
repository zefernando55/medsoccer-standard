-- ====================================================================
-- FIX WELLNESS_LOGS AND RPE_LOGS SCHEMA
-- ====================================================================

-- 1. Update RPE_LOGS
ALTER TABLE public.rpe_logs 
ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Ensure check constraint matches mobile app (0-10)
ALTER TABLE public.rpe_logs DROP CONSTRAINT IF EXISTS rpe_logs_rpe_value_check;
ALTER TABLE public.rpe_logs ADD CONSTRAINT rpe_logs_rpe_value_check CHECK (rpe_value BETWEEN 0 AND 10);

-- 2. Update WELLNESS_LOGS
-- Add organization_id
ALTER TABLE public.wellness_logs 
ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Harmonize columns with Mobile App
DO $$ BEGIN
    -- Rename/Add columns to match mobile app fields
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'stress_level') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'stress') THEN
            ALTER TABLE public.wellness_logs RENAME COLUMN stress TO stress_level;
        ELSE
            ALTER TABLE public.wellness_logs ADD COLUMN stress_level INTEGER CHECK (stress_level BETWEEN 1 AND 5);
        END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'fatigue_level') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'fatigue') THEN
            ALTER TABLE public.wellness_logs RENAME COLUMN fatigue TO fatigue_level;
        ELSE
            ALTER TABLE public.wellness_logs ADD COLUMN fatigue_level INTEGER CHECK (fatigue_level BETWEEN 1 AND 5);
        END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'pain_level') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'muscle_soreness') THEN
            ALTER TABLE public.wellness_logs RENAME COLUMN muscle_soreness TO pain_level;
        ELSE
            ALTER TABLE public.wellness_logs ADD COLUMN pain_level INTEGER CHECK (pain_level BETWEEN 1 AND 5);
        END IF;
    END IF;

    -- sleep_quality already exists from original migration, but ensure check is 1-5
    ALTER TABLE public.wellness_logs DROP CONSTRAINT IF EXISTS wellness_logs_sleep_quality_check;
    ALTER TABLE public.wellness_logs ADD CONSTRAINT wellness_logs_sleep_quality_check CHECK (sleep_quality BETWEEN 1 AND 5);
    
    -- Ensure mood_level exists (reinforce add_mood_to_wellness.sql)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'mood_level') THEN
        ALTER TABLE public.wellness_logs ADD COLUMN mood_level INTEGER CHECK (mood_level BETWEEN 1 AND 5);
    END IF;

END $$;

-- Fix check constraints to be 1-5 for all if they are not already
ALTER TABLE public.wellness_logs DROP CONSTRAINT IF EXISTS wellness_logs_stress_level_check;
ALTER TABLE public.wellness_logs ADD CONSTRAINT wellness_logs_stress_level_check CHECK (stress_level BETWEEN 1 AND 5);

ALTER TABLE public.wellness_logs DROP CONSTRAINT IF EXISTS wellness_logs_fatigue_level_check;
ALTER TABLE public.wellness_logs ADD CONSTRAINT wellness_logs_fatigue_level_check CHECK (fatigue_level BETWEEN 1 AND 5);

ALTER TABLE public.wellness_logs DROP CONSTRAINT IF EXISTS wellness_logs_pain_level_check;
ALTER TABLE public.wellness_logs ADD CONSTRAINT wellness_logs_pain_level_check CHECK (pain_level BETWEEN 1 AND 5);

ALTER TABLE public.wellness_logs DROP CONSTRAINT IF EXISTS wellness_logs_mood_level_check;
ALTER TABLE public.wellness_logs ADD CONSTRAINT wellness_logs_mood_level_check CHECK (mood_level BETWEEN 1 AND 5);

-- Update schema cache
NOTIFY pgrst, 'reload schema';
