-- Migration to add all VALD CSV export fields to vald_tests
-- And support for Max/Mean aggregation logic

DO $$ 
BEGIN 
    -- DynaMo Fields
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'body_region') THEN
        ALTER TABLE public.vald_tests ADD COLUMN body_region TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'l_reps') THEN
        ALTER TABLE public.vald_tests ADD COLUMN l_reps INTEGER;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'r_reps') THEN
        ALTER TABLE public.vald_tests ADD COLUMN r_reps INTEGER;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'n_reps') THEN
        ALTER TABLE public.vald_tests ADD COLUMN n_reps INTEGER;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'neutral_avg') THEN
        ALTER TABLE public.vald_tests ADD COLUMN neutral_avg NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'neutral_rfd') THEN
        ALTER TABLE public.vald_tests ADD COLUMN neutral_rfd NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'l_time_to_peak') THEN
        ALTER TABLE public.vald_tests ADD COLUMN l_time_to_peak NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'r_time_to_peak') THEN
        ALTER TABLE public.vald_tests ADD COLUMN r_time_to_peak NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'n_time_to_peak') THEN
        ALTER TABLE public.vald_tests ADD COLUMN n_time_to_peak NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'neutral_impulse') THEN
        ALTER TABLE public.vald_tests ADD COLUMN neutral_impulse NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'l_max_rom') THEN
        ALTER TABLE public.vald_tests ADD COLUMN l_max_rom NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'r_max_rom') THEN
        ALTER TABLE public.vald_tests ADD COLUMN r_max_rom NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'n_max_rom') THEN
        ALTER TABLE public.vald_tests ADD COLUMN n_max_rom NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'l_avg_rom') THEN
        ALTER TABLE public.vald_tests ADD COLUMN l_avg_rom NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'r_avg_rom') THEN
        ALTER TABLE public.vald_tests ADD COLUMN r_avg_rom NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'n_avg_rom') THEN
        ALTER TABLE public.vald_tests ADD COLUMN n_avg_rom NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'rom_asymmetry') THEN
        ALTER TABLE public.vald_tests ADD COLUMN rom_asymmetry NUMERIC;
    END IF;

    -- ForceDecks Fields
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'bw_kg') THEN
        ALTER TABLE public.vald_tests ADD COLUMN bw_kg NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'tags') THEN
        ALTER TABLE public.vald_tests ADD COLUMN tags TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'additional_load') THEN
        ALTER TABLE public.vald_tests ADD COLUMN additional_load NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'peak_landing_force') THEN
        ALTER TABLE public.vald_tests ADD COLUMN peak_landing_force NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'peak_power_bm') THEN
        ALTER TABLE public.vald_tests ADD COLUMN peak_power_bm NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'rsi_modified') THEN
        ALTER TABLE public.vald_tests ADD COLUMN rsi_modified NUMERIC;
    END IF;

    -- Aggregation Fields for Logic Change
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'max_value') THEN
        ALTER TABLE public.vald_tests ADD COLUMN max_value NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'mean_value') THEN
        ALTER TABLE public.vald_tests ADD COLUMN mean_value NUMERIC;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'is_aggregated') THEN
        ALTER TABLE public.vald_tests ADD COLUMN is_aggregated BOOLEAN DEFAULT FALSE;
    END IF;

END $$;
