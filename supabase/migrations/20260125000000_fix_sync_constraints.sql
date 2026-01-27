
-- Ensure external_load and vald_tests have the necessary unique constraints for UPSERT
-- and align external_load columns if necessary.

DO $$ 
BEGIN
    -- Check if columns exist and rename if necessary (aligning with current DB state)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'external_load' AND column_name = 'session_date') THEN
        ALTER TABLE public.external_load RENAME COLUMN session_date TO date;
    END IF;

    -- Add unique constraint to external_load
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'external_load_player_date_type_key') THEN
        ALTER TABLE public.external_load ADD CONSTRAINT external_load_player_date_type_key UNIQUE (player_id, date, session_type);
    END IF;

    -- Clean up duplicates in vald_tests before adding unique constraint
    -- Keep only the most recent record for each combination
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vald_tests_player_date_type_device_key') THEN
        DELETE FROM public.vald_tests
        WHERE id IN (
            SELECT id
            FROM (
                SELECT id,
                       ROW_NUMBER() OVER (
                           PARTITION BY player_id, test_date, test_type, device
                           ORDER BY created_at DESC
                       ) as rn
                FROM public.vald_tests
            ) t
            WHERE t.rn > 1
        );
        
        -- Now add the unique constraint
        ALTER TABLE public.vald_tests ADD CONSTRAINT vald_tests_player_date_type_device_key UNIQUE (player_id, test_date, test_type, device);
    END IF;
END $$;
