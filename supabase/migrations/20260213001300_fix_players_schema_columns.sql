-- =====================================================
-- SCHEMA REPAIR: PLAYERS TABLE MISSING COLUMNS
-- =====================================================

DO $$
BEGIN
    -- 1. Check date_of_birth
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'players' AND column_name = 'date_of_birth') THEN
        -- Check if it was named birth_date instead
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'players' AND column_name = 'birth_date') THEN
            ALTER TABLE public.players RENAME COLUMN birth_date TO date_of_birth;
        ELSE
            ALTER TABLE public.players ADD COLUMN date_of_birth DATE;
        END IF;
    END IF;

    -- 2. Ensure other columns exist (Reinforcement from previous migrations)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'players' AND column_name = 'height') THEN
        ALTER TABLE public.players ADD COLUMN height NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'players' AND column_name = 'weight') THEN
        ALTER TABLE public.players ADD COLUMN weight NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'players' AND column_name = 'monthly_salary') THEN
        ALTER TABLE public.players ADD COLUMN monthly_salary NUMERIC DEFAULT 0;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'players' AND column_name = 'number') THEN
        ALTER TABLE public.players ADD COLUMN number INTEGER;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'players' AND column_name = 'position') THEN
        ALTER TABLE public.players ADD COLUMN position TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'players' AND column_name = 'photo_url') THEN
        ALTER TABLE public.players ADD COLUMN photo_url TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'players' AND column_name = 'organization_id') THEN
        ALTER TABLE public.players ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
    END IF;
END $$;

-- Force a schema cache refresh by doing a dummy comment
COMMENT ON TABLE public.players IS 'Tabla de jugadores de MedSoccer Pro';
