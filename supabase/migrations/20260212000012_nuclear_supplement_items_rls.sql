-- Nuclear fix for supplement items RLS - allow all operations for owners/admins/nutritionists
-- This ensures that the INSERT operation works correctly

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view supplement items in their org" ON public.nutrition_supplement_items;
DROP POLICY IF EXISTS "Nutritionists and Admins can manage supplement items" ON public.nutrition_supplement_items;
DROP POLICY IF EXISTS "Nutritionists and Adms can manage supplement items" ON public.nutrition_supplement_items;

-- Disable RLS temporarily to test
ALTER TABLE public.nutrition_supplement_items DISABLE ROW LEVEL SECURITY;

-- Re-enable RLS
ALTER TABLE public.nutrition_supplement_items ENABLE ROW LEVEL SECURITY;

-- Create a simple, permissive policy for owners/admins/nutritionists
CREATE POLICY "Allow all for nutritionists and admins"
ON public.nutrition_supplement_items
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista')
    )
);

-- Create read policy for other users
CREATE POLICY "Users can view supplement items"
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
