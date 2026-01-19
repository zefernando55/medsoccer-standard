-- Add photo_url to sessions table
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS photo_url TEXT;
