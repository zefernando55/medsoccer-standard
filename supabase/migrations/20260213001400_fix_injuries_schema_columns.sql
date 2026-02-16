-- =====================================================
-- SCHEMA REPAIR: INJURIES TABLE MISSING COLUMNS
-- =====================================================

DO $$
BEGIN
    -- 1. Check body_zone
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'body_zone') THEN
        -- Check if it was named body_part or zone or area
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'body_part') THEN
            ALTER TABLE public.injuries RENAME COLUMN body_part TO body_zone;
        ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'location') THEN
            ALTER TABLE public.injuries RENAME COLUMN location TO body_zone;
        ELSE
            ALTER TABLE public.injuries ADD COLUMN body_zone TEXT;
        END IF;
    END IF;

    -- 2. Ensure injury_date exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'injury_date') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'date') THEN
            ALTER TABLE public.injuries RENAME COLUMN date TO injury_date;
        ELSE
            ALTER TABLE public.injuries ADD COLUMN injury_date DATE DEFAULT CURRENT_DATE;
        END IF;
    END IF;

    -- 3. Ensure other expected columns exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'injury_type') THEN
        ALTER TABLE public.injuries ADD COLUMN injury_type TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'diagnosis') THEN
        ALTER TABLE public.injuries ADD COLUMN diagnosis TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'side') THEN
        ALTER TABLE public.injuries ADD COLUMN side TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'severity') THEN
        ALTER TABLE public.injuries ADD COLUMN severity TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'expected_return_date') THEN
        ALTER TABLE public.injuries ADD COLUMN expected_return_date DATE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'competitive_discharge_date') THEN
        ALTER TABLE public.injuries ADD COLUMN competitive_discharge_date DATE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'organization_id') THEN
        ALTER TABLE public.injuries ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'status') THEN
        ALTER TABLE public.injuries ADD COLUMN status TEXT DEFAULT ' activa';
    END IF;

END $$;

-- Force a schema cache refresh
COMMENT ON TABLE public.injuries IS 'Tabla de lesiones de MedSoccer Pro';
