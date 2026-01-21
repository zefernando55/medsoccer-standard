-- Add sort_order column to methodology_exercise_types
ALTER TABLE public.methodology_exercise_types ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;

-- Add sort_order column to methodology_treatment_techniques
ALTER TABLE public.methodology_treatment_techniques ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;
