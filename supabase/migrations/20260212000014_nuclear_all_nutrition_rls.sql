-- NUCLEAR FIX: RLS policies for all nutrition tables
-- This ensures owners/admins/nutritionists can see ALL data in their organization

-- ============================================
-- NUTRITION SUPPLEMENTS
-- ============================================
DROP POLICY IF EXISTS "Users can view nutrition supplements in their org" ON public.nutrition_supplements;
DROP POLICY IF EXISTS "Nutritionists and Adms can manage nutrition supplements" ON public.nutrition_supplements;

ALTER TABLE public.nutrition_supplements DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_supplements ENABLE ROW LEVEL SECURITY;

-- Allow staff to see and manage all
CREATE POLICY "Staff can manage all supplements"
ON public.nutrition_supplements FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista')
    )
);

-- ============================================
-- HYDRATION LOGS
-- ============================================
DROP POLICY IF EXISTS "Users can view hydration logs in their org" ON public.hydration_logs;
DROP POLICY IF EXISTS "Nutritionists and Adms can manage hydration logs" ON public.hydration_logs;
DROP POLICY IF EXISTS "Allow authenticated users to read hydration logs" ON public.hydration_logs;
DROP POLICY IF EXISTS "Allow nutritionists to manage hydration logs" ON public.hydration_logs;

ALTER TABLE public.hydration_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.hydration_logs ENABLE ROW LEVEL SECURITY;

-- Allow all org members to see
CREATE POLICY "Org members can view hydration logs"
ON public.hydration_logs FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

-- Allow staff to manage
CREATE POLICY "Staff can manage hydration logs"
ON public.hydration_logs FOR INSERT TO authenticated
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista')
    )
);

CREATE POLICY "Staff can update hydration logs"
ON public.hydration_logs FOR UPDATE TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista')
    )
);

CREATE POLICY "Staff can delete hydration logs"
ON public.hydration_logs FOR DELETE TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista')
    )
);

-- ============================================
-- WEEKLY MENUS
-- ============================================
DROP POLICY IF EXISTS "Users can view weekly menus in their org" ON public.weekly_menus;
DROP POLICY IF EXISTS "Nutritionists and Adms can manage weekly menus" ON public.weekly_menus;

ALTER TABLE public.weekly_menus DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_menus ENABLE ROW LEVEL SECURITY;

-- Allow all org members to see
CREATE POLICY "Org members can view menus"
ON public.weekly_menus FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

-- Allow staff to manage
CREATE POLICY "Staff can manage menus"
ON public.weekly_menus FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista')
    )
);

-- ============================================
-- DAILY MENU OPTIONS
-- ============================================
DROP POLICY IF EXISTS "Users can view daily menu options" ON public.daily_menu_options;
DROP POLICY IF EXISTS "Nutritionists and Adms can manage daily menu options" ON public.daily_menu_options;

ALTER TABLE public.daily_menu_options DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_menu_options ENABLE ROW LEVEL SECURITY;

-- Allow all org members to see
CREATE POLICY "Org members can view menu options"
ON public.daily_menu_options FOR SELECT TO authenticated
USING (
    weekly_menu_id IN (
        SELECT id FROM public.weekly_menus WHERE organization_id IN (
            SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
        )
    )
);

-- Allow staff to manage
CREATE POLICY "Staff can manage menu options"
ON public.daily_menu_options FOR ALL TO authenticated
USING (
    weekly_menu_id IN (
        SELECT id FROM public.weekly_menus WHERE organization_id IN (
            SELECT organization_id FROM public.organization_members 
            WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
        )
    )
)
WITH CHECK (
    weekly_menu_id IN (
        SELECT id FROM public.weekly_menus WHERE organization_id IN (
            SELECT organization_id FROM public.organization_members 
            WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
        )
    )
);
