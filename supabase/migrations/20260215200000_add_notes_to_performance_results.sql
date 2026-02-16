-- Add notes column to performance_test_results
ALTER TABLE public.performance_test_results ADD COLUMN IF NOT EXISTS notes TEXT;
