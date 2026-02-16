-- Final fix for nutrition and supplements RLS for players
-- Ensure players can ALWAYS see their own records even if organization membership is messy

-- 1. Nutrition Supplements
DROP POLICY IF EXISTS "Players can view their own supplements" ON public.nutrition_supplements;
CREATE POLICY "Players can view their own supplements"
ON public.nutrition_supplements FOR SELECT
TO authenticated
USING (
    player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
);

-- 2. Supplement Items (linked to own supplements)
DROP POLICY IF EXISTS "Players can view their own supplement items" ON public.nutrition_supplement_items;
CREATE POLICY "Players can view their own supplement items"
ON public.nutrition_supplement_items FOR SELECT
TO authenticated
USING (
    supplement_guideline_id IN (
        SELECT id FROM public.nutrition_supplements 
        WHERE player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
    )
);

-- 3. Weekly Menus (Players should see 'sent' menus of their organization)
-- This relies on organization_id, so we ensure the link is solid
DROP POLICY IF EXISTS "Players can view sent menus of their org" ON public.weekly_menus;
CREATE POLICY "Players can view sent menus of their org"
ON public.weekly_menus FOR SELECT
TO authenticated
USING (
    status = 'sent' AND
    organization_id IN (
        SELECT organization_id FROM public.players WHERE user_id = auth.uid()
    )
);

-- 4. Daily Menu Options (via menus)
DROP POLICY IF EXISTS "Players can view menu options of their org" ON public.daily_menu_options;
CREATE POLICY "Players can view menu options of their org"
ON public.daily_menu_options FOR SELECT
TO authenticated
USING (
    weekly_menu_id IN (
        SELECT id FROM public.weekly_menus 
        WHERE organization_id IN (
            SELECT organization_id FROM public.players WHERE user_id = auth.uid()
        )
    )
);

-- 5. Player Menu Selections (already has own-record policy, but ensuring)
DROP POLICY IF EXISTS "Players can manage their own selections definitive" ON public.player_menu_selections;
CREATE POLICY "Players can manage their own selections definitive"
ON public.player_menu_selections FOR ALL
TO authenticated
USING (
    player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
)
WITH CHECK (
    player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
);
