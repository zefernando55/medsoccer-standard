-- Add phase column to treatments table for consistency with sessions
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS phase TEXT;
