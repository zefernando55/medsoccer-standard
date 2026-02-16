-- Create supplements catalog table
CREATE TABLE IF NOT EXISTS public.supplements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    type TEXT, -- energy, recovery, health, performance, etc.
    photo_url TEXT,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.supplements ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "Users can view supplements in their org" ON public.supplements;
CREATE POLICY "Users can view supplements in their org"
ON public.supplements FOR SELECT
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
));

DROP POLICY IF EXISTS "Nutritionists and Adms can manage supplements" ON public.supplements;
CREATE POLICY "Nutritionists and Adms can manage supplements"
ON public.supplements FOR ALL
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members 
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
));

-- Update nutrition_supplements table to support multiple names
-- We convert the existing 'name' column to support an array of strings if needed, 
-- but for simplicity in the UI and to maintain backward compatibility if there was data, 
-- we will use a TEXT column and store them as a JSON string or comma-separated.
-- Actually, let's use JSONB for future flexibility.

ALTER TABLE public.nutrition_supplements RENAME COLUMN name TO name_old;
ALTER TABLE public.nutrition_supplements ADD COLUMN supplement_names TEXT[] DEFAULT '{}';

-- Migration: Copy old names to the new array column (optional but good practice)
UPDATE public.nutrition_supplements SET supplement_names = ARRAY[name_old] WHERE name_old IS NOT NULL;

-- Trigger for updated_at
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_supplements_updated_at') THEN
        CREATE TRIGGER update_supplements_updated_at BEFORE UPDATE ON public.supplements FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;
