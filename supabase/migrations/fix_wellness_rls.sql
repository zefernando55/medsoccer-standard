-- FIX WELLNESS RLS
-- This script ensures the wellness_logs table is accessible.

-- 1. Enable RLS (Good practice, ensuring we control it)
ALTER TABLE public.wellness_logs ENABLE ROW LEVEL SECURITY;

-- 2. Create/Replace Policies
-- Using DO block to avoid 'policy already exists' errors

DO $$
BEGIN
    -- READ
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'wellness_logs' AND policyname = 'Enable read access for all authenticated users') THEN
        CREATE POLICY "Enable read access for all authenticated users" ON public.wellness_logs FOR SELECT TO authenticated USING (true);
    END IF;

    -- INSERT
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'wellness_logs' AND policyname = 'Enable insert access for all authenticated users') THEN
        CREATE POLICY "Enable insert access for all authenticated users" ON public.wellness_logs FOR INSERT TO authenticated WITH CHECK (true);
    END IF;

    -- UPDATE
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'wellness_logs' AND policyname = 'Enable update access for all authenticated users') THEN
        CREATE POLICY "Enable update access for all authenticated users" ON public.wellness_logs FOR UPDATE TO authenticated USING (true);
    END IF;
END $$;
