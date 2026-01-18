-- Add staff_id column to treatments table
ALTER TABLE public.treatments 
ADD COLUMN IF NOT EXISTS staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL;

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_treatments_staff_id ON public.treatments(staff_id);
