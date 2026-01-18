-- Add new columns for enhanced session tracking
ALTER TABLE public.sessions 
ADD COLUMN IF NOT EXISTS objective TEXT,
ADD COLUMN IF NOT EXISTS session_time TIME DEFAULT '10:00',
ADD COLUMN IF NOT EXISTS session_number INTEGER,
ADD COLUMN IF NOT EXISTS microcycle TEXT,
ADD COLUMN IF NOT EXISTS phase TEXT,
ADD COLUMN IF NOT EXISTS work_type TEXT CHECK (work_type IN ('gym', 'field', 'mixed', 'other'));
