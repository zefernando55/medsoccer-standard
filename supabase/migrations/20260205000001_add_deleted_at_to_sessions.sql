-- Add deleted_at column to sessions table
ALTER TABLE public.sessions 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Create index for better performance on queries filtering by deleted_at
CREATE INDEX IF NOT EXISTS idx_sessions_deleted_at ON public.sessions(deleted_at);
