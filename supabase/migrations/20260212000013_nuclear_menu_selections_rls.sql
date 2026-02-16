-- Nuclear fix for menu selections RLS - ensure players can insert from mobile app

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view menu selections in their org" ON public.player_menu_selections;
DROP POLICY IF EXISTS "Players can manage their own menu selections" ON public.player_menu_selections;
DROP POLICY IF EXISTS "Nutritionists and Adms can manage all menu selections" ON public.player_menu_selections;
DROP POLICY IF EXISTS "Nutritionists, Doctors and Admins can manage all menu selections" ON public.player_menu_selections;

-- Disable RLS temporarily
ALTER TABLE public.player_menu_selections DISABLE ROW LEVEL SECURITY;

-- Re-enable RLS
ALTER TABLE public.player_menu_selections ENABLE ROW LEVEL SECURITY;

-- Create simple policy for players to manage their own selections
CREATE POLICY "Players can manage their own selections"
ON public.player_menu_selections
FOR ALL
TO authenticated
USING (
    player_id IN (
        SELECT id FROM public.players WHERE user_id = auth.uid()
    )
)
WITH CHECK (
    player_id IN (
        SELECT id FROM public.players WHERE user_id = auth.uid()
    )
);

-- Create policy for nutritionists/admins/doctors to manage all
CREATE POLICY "Staff can manage all menu selections"
ON public.player_menu_selections
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
);

-- Create read policy for all org members
CREATE POLICY "Org members can view selections"
ON public.player_menu_selections
FOR SELECT
TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);
