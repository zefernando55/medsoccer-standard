-- Migration to fix exercise creation and filtering
-- 1. Remove the restrictive check constraint on exercise types
ALTER TABLE public.exercises DROP CONSTRAINT IF EXISTS exercises_type_check;

-- 2. Add an optional subtype column for better filtering in the future
-- (Keeping the 'type' column as the main category)
ALTER TABLE public.exercises ADD COLUMN IF NOT EXISTS subtype TEXT;

-- 3. Ensure RLS is still correct (should be as we are only adding a column)
