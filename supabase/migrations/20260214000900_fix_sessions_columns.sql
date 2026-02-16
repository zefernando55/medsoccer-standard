-- ====================================================================
-- FIX SESSIONS SCHEMA (facility, material, organization_id)
-- ====================================================================

ALTER TABLE public.sessions 
ADD COLUMN IF NOT EXISTS facility TEXT,
ADD COLUMN IF NOT EXISTS material TEXT,
ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id),
ADD COLUMN IF NOT EXISTS photo_url TEXT,
ADD COLUMN IF NOT EXISTS staff_id UUID REFERENCES public.staff(id);

-- Ensure other enhanced columns exist (v2/v3)
ALTER TABLE public.sessions 
ADD COLUMN IF NOT EXISTS objective TEXT,
ADD COLUMN IF NOT EXISTS session_time TIME DEFAULT '10:00',
ADD COLUMN IF NOT EXISTS session_number INTEGER,
ADD COLUMN IF NOT EXISTS microcycle TEXT,
ADD COLUMN IF NOT EXISTS phase TEXT,
ADD COLUMN IF NOT EXISTS work_type TEXT CHECK (work_type IN ('gym', 'field', 'mixed', 'other'));

-- Update schema cache
NOTIFY pgrst, 'reload schema';
