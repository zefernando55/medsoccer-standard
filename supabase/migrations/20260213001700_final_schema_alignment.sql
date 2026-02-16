-- =====================================================
-- SCHEMA ALIGNMENT: FIX FIELD NAME DISCREPANCIES
-- =====================================================

DO $$
BEGIN
    -- 1. Align injuries.expected_return_date -> expected_recovery_date
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'expected_return_date') THEN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'expected_recovery_date') THEN
            ALTER TABLE public.injuries RENAME COLUMN expected_return_date TO expected_recovery_date;
        ELSE
            -- Both exist? Drop the redundant one or just ignore. In this case, standardizing on recovery_date.
            -- If recovery_date is empty but return_date has data, we might want to copy.
            UPDATE public.injuries SET expected_recovery_date = expected_return_date WHERE expected_recovery_date IS NULL;
            ALTER TABLE public.injuries DROP COLUMN expected_return_date;
        END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'expected_recovery_date') THEN
        ALTER TABLE public.injuries ADD COLUMN expected_recovery_date DATE;
    END IF;

    -- 2. Align any other session discrepancies discovered
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sessions') THEN
        -- gym_volume check
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'gym_volume') THEN
            ALTER TABLE public.sessions ADD COLUMN gym_volume NUMERIC DEFAULT 0;
        END IF;
        
        -- staff_id check (some versions might use creator_id or fisio_id)
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'staff_id') THEN
            ALTER TABLE public.sessions ADD COLUMN staff_id UUID;
        END IF;
    END IF;

END $$;

-- Force a schema cache refresh
COMMENT ON TABLE public.injuries IS 'Tabla de lesiones alineada con el código frontend';
COMMENT ON TABLE public.sessions IS 'Tabla de sesiones alineada con el código frontend';
