-- Fix for Menu Selections not appearing in Web Dashboard
-- This ensures organization_id is always correctly set even if the mobile app doesn't send it.

-- 1. Create the trigger function
CREATE OR REPLACE FUNCTION public.sync_menu_selection_organization()
RETURNS TRIGGER AS $$
BEGIN
    -- If organization_id is null, get it from the player
    IF NEW.organization_id IS NULL THEN
        SELECT organization_id INTO NEW.organization_id
        FROM public.players
        WHERE id = NEW.player_id;
    END IF;
    
    -- If still null, get it from the weekly menu
    IF NEW.organization_id IS NULL THEN
        SELECT organization_id INTO NEW.organization_id
        FROM public.weekly_menus
        WHERE id = NEW.weekly_menu_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Attach trigger to player_menu_selections
DROP TRIGGER IF EXISTS tr_sync_menu_selection_org ON public.player_menu_selections;
CREATE TRIGGER tr_sync_menu_selection_org
BEFORE INSERT OR UPDATE ON public.player_menu_selections
FOR EACH ROW EXECUTE FUNCTION public.sync_menu_selection_organization();

-- 3. Update RLS policies to be more inclusive (add medico role)
DROP POLICY IF EXISTS "Nutritionists and Adms can manage all menu selections" ON public.player_menu_selections;
CREATE POLICY "Nutritionists, Doctors and Admins can manage all menu selections"
ON public.player_menu_selections FOR ALL
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members 
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista', 'medico')
));

-- 4. Ensure players can insert even if they don't provide organization_id 
-- We do this by making the column nullable at DB level temporarily or just relying on the trigger
-- Since the trigger runs BEFORE INSERT, it will satisfy the NOT NULL constraint.
-- However, for RLS "WITH CHECK" to pass if there was a policy checking org, we'd need care.
-- Current player policy doesn't check org, so it's fine.

-- 5. Repair existing data (if any was saved with wrong/missing org)
UPDATE public.player_menu_selections s
SET organization_id = p.organization_id
FROM public.players p
WHERE s.player_id = p.id AND s.organization_id IS NULL;
