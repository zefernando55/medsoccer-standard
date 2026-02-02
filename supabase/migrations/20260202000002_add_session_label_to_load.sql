-- Add session_label and tags support to external_load
ALTER TABLE public.external_load ADD COLUMN IF NOT EXISTS session_label TEXT;
ALTER TABLE public.external_load ADD COLUMN IF NOT EXISTS catapult_tags TEXT[];
