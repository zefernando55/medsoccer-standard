-- Add staff_id to sessions table
ALTER TABLE public.sessions 
ADD COLUMN IF NOT EXISTS staff_id UUID REFERENCES public.staff(id);

-- Update RLS if needed (usually true for select on joined tables)
-- Already handled by broad policies in original migration.
