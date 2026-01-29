-- Add photo_url column to exercises table
ALTER TABLE public.exercises ADD COLUMN IF NOT EXISTS photo_url TEXT;

-- Update existing exercises (optional, if we want to move some media_url to photo_url, but for now just adding the column is enough)
COMMENT ON COLUMN public.exercises.photo_url IS 'Store internal storage path for images/videos separately from external media_url';
