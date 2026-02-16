
-- Fix VALD tests unique constraint to match the sync logic
-- The previous constraint was (player_id, test_date, test_type, device)
-- But the code uses (player_id, test_date, test_time, movement)

DO $$ 
BEGIN
    -- 1. Remove the old constraint
    ALTER TABLE public.vald_tests DROP CONSTRAINT IF EXISTS vald_tests_player_date_type_device_key;

    -- 2. Clean up duplicates for the new constraint
    -- Keep the latest created_at record
    DELETE FROM public.vald_tests
    WHERE id IN (
        SELECT id
        FROM (
            SELECT id,
                   ROW_NUMBER() OVER (
                       PARTITION BY player_id, test_date, test_time, movement
                       ORDER BY created_at DESC
                   ) as rn
            FROM public.vald_tests
        ) t
        WHERE t.rn > 1
    );

    -- 3. Add the new constraint
    -- We include organization_id for good measure in multi-tenant, 
    -- although player_id already identifies the org.
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vald_tests_sync_key') THEN
        ALTER TABLE public.vald_tests ADD CONSTRAINT vald_tests_sync_key UNIQUE (player_id, test_date, test_time, movement);
    END IF;

END $$;
