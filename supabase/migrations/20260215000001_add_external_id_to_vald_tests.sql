-- Add external_id to vald_tests for better synchronization
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'external_id') THEN
        ALTER TABLE public.vald_tests ADD COLUMN external_id TEXT;
        ALTER TABLE public.vald_tests ADD CONSTRAINT vald_tests_external_id_key UNIQUE (external_id);
        CREATE INDEX idx_vald_tests_external_id ON public.vald_tests(external_id);
    END IF;
END $$;
