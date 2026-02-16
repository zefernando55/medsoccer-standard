-- Ensure notes column exists in performance_test_results
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'performance_test_results'
        AND column_name = 'notes'
    ) THEN
        ALTER TABLE public.performance_test_results ADD COLUMN notes TEXT;
    END IF;
END $$;

-- Reload schema cache (simulated by comment, Supabase usually handles this)
NOTIFY pgrst, 'reload schema';
