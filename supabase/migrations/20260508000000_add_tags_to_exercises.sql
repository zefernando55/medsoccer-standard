-- Add tags column to exercises
ALTER TABLE public.exercises ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';
