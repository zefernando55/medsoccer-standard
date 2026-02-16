-- Refactor supplements system to support multiple players and individual supplement items
-- Each guideline can have multiple players and multiple supplement items
-- Each supplement item has its own dosage, type, and timing

-- Create new table for individual supplement items within a guideline
CREATE TABLE IF NOT EXISTS public.nutrition_supplement_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplement_guideline_id UUID NOT NULL REFERENCES public.nutrition_supplements(id) ON DELETE CASCADE,
    supplement_name TEXT NOT NULL, -- from catalog
    dosage TEXT NOT NULL,
    type TEXT NOT NULL, -- energy, recovery, health, performance
    timing TEXT NOT NULL, -- pre, during, post
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add new columns to nutrition_supplements for the new structure
ALTER TABLE public.nutrition_supplements 
    ADD COLUMN IF NOT EXISTS days_of_week INTEGER[] DEFAULT '{}', -- 0=Sunday, 1=Monday, ..., 6=Saturday
    ADD COLUMN IF NOT EXISTS is_template BOOLEAN DEFAULT false; -- true if this is the original template

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_supplement_items_guideline 
    ON public.nutrition_supplement_items(supplement_guideline_id);

CREATE INDEX IF NOT EXISTS idx_supplements_days 
    ON public.nutrition_supplements USING GIN(days_of_week);

-- Enable RLS on new table
ALTER TABLE public.nutrition_supplement_items ENABLE ROW LEVEL SECURITY;

-- RLS Policies for supplement items
DROP POLICY IF EXISTS "Users can view supplement items in their org" ON public.nutrition_supplement_items;
CREATE POLICY "Users can view supplement items in their org"
ON public.nutrition_supplement_items FOR SELECT
TO authenticated
USING (supplement_guideline_id IN (
    SELECT id FROM public.nutrition_supplements WHERE organization_id IN (
        SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
    )
));

DROP POLICY IF EXISTS "Nutritionists and Adms can manage supplement items" ON public.nutrition_supplement_items;
CREATE POLICY "Nutritionists and Adms can manage supplement items"
ON public.nutrition_supplement_items FOR ALL
TO authenticated
USING (supplement_guideline_id IN (
    SELECT id FROM public.nutrition_supplements WHERE organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
    )
));

-- Trigger for updated_at
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_supplement_items_updated_at') THEN
        CREATE TRIGGER update_supplement_items_updated_at 
        BEFORE UPDATE ON public.nutrition_supplement_items 
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Migration note: 
-- The old 'supplement_names' array and 'type', 'timing', 'dosage' columns will be deprecated
-- but kept for backward compatibility during transition.
-- New guidelines will use the nutrition_supplement_items table instead.
