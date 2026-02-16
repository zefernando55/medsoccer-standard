-- Fix RLS policies for nutrition_supplement_items to allow INSERT operations

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view supplement items in their org" ON public.nutrition_supplement_items;
DROP POLICY IF EXISTS "Nutritionists and Adms can manage supplement items" ON public.nutrition_supplement_items;

-- Create comprehensive policy for nutritionists and admins with proper WITH CHECK
CREATE POLICY "Nutritionists and Admins can manage supplement items"
ON public.nutrition_supplement_items
FOR ALL
TO authenticated
USING (
    supplement_guideline_id IN (
        SELECT id FROM public.nutrition_supplements 
        WHERE organization_id IN (
            SELECT organization_id FROM public.organization_members 
            WHERE user_id = auth.uid() 
            AND role IN ('owner', 'admin', 'nutricionista')
        )
    )
)
WITH CHECK (
    supplement_guideline_id IN (
        SELECT id FROM public.nutrition_supplements 
        WHERE organization_id IN (
            SELECT organization_id FROM public.organization_members 
            WHERE user_id = auth.uid() 
            AND role IN ('owner', 'admin', 'nutricionista')
        )
    )
);

-- Create read-only policy for all authenticated users in the org
CREATE POLICY "Users can view supplement items in their org"
ON public.nutrition_supplement_items
FOR SELECT
TO authenticated
USING (
    supplement_guideline_id IN (
        SELECT id FROM public.nutrition_supplements 
        WHERE organization_id IN (
            SELECT organization_id FROM public.organization_members 
            WHERE user_id = auth.uid()
        )
    )
);
