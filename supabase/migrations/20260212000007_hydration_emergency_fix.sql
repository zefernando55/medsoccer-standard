-- EMERGENCY HYDRATION REPAIR MIGRATION
-- This migration ensures the table is correct and RLS is fully open for management roles.

-- 1. Ensure columns exist (just in case)
ALTER TABLE public.hydration_logs ADD COLUMN IF NOT EXISTS sosm DECIMAL(6,2);
ALTER TABLE public.hydration_logs ADD COLUMN IF NOT EXISTS sosm_baseline DECIMAL(6,2);
ALTER TABLE public.hydration_logs ADD COLUMN IF NOT EXISTS hydration_status TEXT;

-- 2. Clear restrictive policies
DROP POLICY IF EXISTS "Nutritionists and Adms can manage hydration logs" ON public.hydration_logs;
DROP POLICY IF EXISTS "Nutritionists, Doctors and Admins can manage hydration logs" ON public.hydration_logs;

-- 3. Create a clean, powerful policy for staff
CREATE POLICY "Staff management of hydration logs"
ON public.hydration_logs FOR ALL
TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
    OR (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
    OR (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
);

-- 4. Safety trigger: Auto-assign organization_id if missing
CREATE OR REPLACE FUNCTION public.sync_hydration_organization()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.organization_id IS NULL THEN
        SELECT organization_id INTO NEW.organization_id FROM public.players WHERE id = NEW.player_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_sync_hydration_org ON public.hydration_logs;
CREATE TRIGGER tr_sync_hydration_org
BEFORE INSERT ON public.hydration_logs
FOR EACH ROW EXECUTE FUNCTION public.sync_hydration_organization();
