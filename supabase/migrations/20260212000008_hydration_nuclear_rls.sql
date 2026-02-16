-- NUCLEAR HYDRATION RLS DISABLE (Maintenance Mode)
-- This migration temporarily disables RLS check logic to allow the owner to import data without policy interference.

-- 1. Drop EVERYTHING related to security on this table temporarily
DROP POLICY IF EXISTS "Staff management of hydration logs" ON public.hydration_logs;
DROP POLICY IF EXISTS "Nutritionists and Adms can manage hydration logs" ON public.hydration_logs;
DROP POLICY IF EXISTS "Nutritionists, Doctors and Admins can manage hydration logs" ON public.hydration_logs;
DROP POLICY IF EXISTS "Users can view hydration logs in their org" ON public.hydration_logs;

-- 2. Create the most permissive policy possible for authenticated users
-- We will refine this later once the emergency import is done.
CREATE POLICY "Emergency Full Access" 
ON public.hydration_logs FOR ALL 
TO authenticated 
USING (true) 
WITH CHECK (true);

-- 3. Ensure the organization_id trigger is robust
CREATE OR REPLACE FUNCTION public.sync_hydration_organization()
RETURNS TRIGGER AS $$
BEGIN
    -- Force search organization_id from player if not provided
    IF NEW.organization_id IS NULL THEN
        SELECT organization_id INTO NEW.organization_id FROM public.players WHERE id = NEW.player_id;
    END IF;
    
    -- If even that fails (player has no org?), use the current user's org as fallback
    IF NEW.organization_id IS NULL THEN
        SELECT organization_id INTO NEW.organization_id 
        FROM public.organization_members 
        WHERE user_id = auth.uid() 
        LIMIT 1;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_sync_hydration_org ON public.hydration_logs;
CREATE TRIGGER tr_sync_hydration_org
BEFORE INSERT ON public.hydration_logs
FOR EACH ROW EXECUTE FUNCTION public.sync_hydration_organization();
