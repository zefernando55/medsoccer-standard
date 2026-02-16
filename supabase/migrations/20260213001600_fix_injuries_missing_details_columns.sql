-- =====================================================
-- SCHEMA REPAIR: INJURIES TABLE MISSING DETAIL COLUMNS
-- =====================================================

DO $$
BEGIN
    -- 1. activity_type (The one requested by the user)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'activity_type') THEN
        ALTER TABLE public.injuries ADD COLUMN activity_type TEXT DEFAULT 'Entrenamiento';
    END IF;

    -- 2. mechanism_type
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'mechanism_type') THEN
        ALTER TABLE public.injuries ADD COLUMN mechanism_type TEXT DEFAULT 'Contacto';
    END IF;

    -- 3. prognosis
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'prognosis') THEN
        ALTER TABLE public.injuries ADD COLUMN prognosis TEXT DEFAULT '1-3 días';
    END IF;

    -- 4. surface
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'surface') THEN
        ALTER TABLE public.injuries ADD COLUMN surface TEXT;
    END IF;

    -- 5. recurrence
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'recurrence') THEN
        ALTER TABLE public.injuries ADD COLUMN recurrence BOOLEAN DEFAULT false;
    END IF;

    -- 6. Discharges and Recovery dates
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'actual_recovery_date') THEN
        ALTER TABLE public.injuries ADD COLUMN actual_recovery_date DATE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'medical_discharge_date') THEN
        ALTER TABLE public.injuries ADD COLUMN medical_discharge_date DATE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'sport_discharge_date') THEN
        ALTER TABLE public.injuries ADD COLUMN sport_discharge_date DATE;
    END IF;

    -- 7. Media and Complex data
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'video_analysis_url') THEN
        ALTER TABLE public.injuries ADD COLUMN video_analysis_url TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'diagnostic_files') THEN
        ALTER TABLE public.injuries ADD COLUMN diagnostic_files JSONB DEFAULT '[]'::jsonb;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'body_zone_point') THEN
        ALTER TABLE public.injuries ADD COLUMN body_zone_point JSONB;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'recovery_criteria') THEN
        ALTER TABLE public.injuries ADD COLUMN recovery_criteria JSONB DEFAULT '{"medical": [], "sport": [], "competitive": []}'::jsonb;
    END IF;

    -- 8. Text fields
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'treatment_plan') THEN
        ALTER TABLE public.injuries ADD COLUMN treatment_plan TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'mechanism') THEN
        ALTER TABLE public.injuries ADD COLUMN mechanism TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'description') THEN
        ALTER TABLE public.injuries ADD COLUMN description TEXT;
    END IF;

END $$;

-- Force a schema cache refresh
COMMENT ON TABLE public.injuries IS 'Tabla de lesiones con todos los campos de detalle';
