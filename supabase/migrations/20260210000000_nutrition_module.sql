-- Update organization_members role check
-- We first check if the constraint exists, as the previous migration might have different name or not exist yet
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'organization_members_role_check') THEN
        ALTER TABLE public.organization_members DROP CONSTRAINT organization_members_role_check;
    END IF;
END $$;

ALTER TABLE public.organization_members ADD CONSTRAINT organization_members_role_check CHECK (role IN ('owner', 'admin', 'fisio', 'preparador', 'jugador', 'nutricionista', 'medico'));

-- Create nutrition tables
CREATE TABLE IF NOT EXISTS public.nutrition_supplements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT, -- energy, recovery, health, etc.
    timing TEXT, -- pre, during, post
    dosage TEXT,
    start_date DATE NOT NULL,
    end_date DATE,
    notes TEXT,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.hydration_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    pre_weight DECIMAL(5,2),
    post_weight DECIMAL(5,2),
    fluid_intake INTEGER, -- in ml
    urine_color INTEGER CHECK (urine_color BETWEEN 1 AND 8),
    observations TEXT,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.weekly_menus (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    week_start_date DATE NOT NULL,
    title TEXT,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'closed')),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.daily_menu_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    weekly_menu_id UUID NOT NULL REFERENCES public.weekly_menus(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    meal_type TEXT NOT NULL CHECK (meal_type IN ('lunch', 'dinner')),
    options JSONB NOT NULL, -- Array of objects: {id, name, description, nutritional_info, image_url}
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.player_menu_selections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    weekly_menu_id UUID NOT NULL REFERENCES public.weekly_menus(id) ON DELETE CASCADE,
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    meal_type TEXT NOT NULL,
    option_id TEXT NOT NULL,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(player_id, date, meal_type)
);

-- Enable RLS
ALTER TABLE public.nutrition_supplements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hydration_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_menu_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_menu_selections ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Nutrition Supplements
DROP POLICY IF EXISTS "Users can view nutrition supplements in their org" ON public.nutrition_supplements;
CREATE POLICY "Users can view nutrition supplements in their org"
ON public.nutrition_supplements FOR SELECT
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
));

DROP POLICY IF EXISTS "Nutritionists and Adms can manage nutrition supplements" ON public.nutrition_supplements;
CREATE POLICY "Nutritionists and Adms can manage nutrition supplements"
ON public.nutrition_supplements FOR ALL
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members 
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
));

-- Hydration Logs
DROP POLICY IF EXISTS "Users can view hydration logs in their org" ON public.hydration_logs;
CREATE POLICY "Users can view hydration logs in their org"
ON public.hydration_logs FOR SELECT
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
));

DROP POLICY IF EXISTS "Nutritionists and Adms can manage hydration logs" ON public.hydration_logs;
CREATE POLICY "Nutritionists and Adms can manage hydration logs"
ON public.hydration_logs FOR ALL
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members 
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
));

-- Weekly Menus
DROP POLICY IF EXISTS "Users can view weekly menus in their org" ON public.weekly_menus;
CREATE POLICY "Users can view weekly menus in their org"
ON public.weekly_menus FOR SELECT
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
));

DROP POLICY IF EXISTS "Nutritionists and Adms can manage weekly menus" ON public.weekly_menus;
CREATE POLICY "Nutritionists and Adms can manage weekly menus"
ON public.weekly_menus FOR ALL
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members 
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
));

-- Daily Menu Options
DROP POLICY IF EXISTS "Users can view daily menu options" ON public.daily_menu_options;
CREATE POLICY "Users can view daily menu options"
ON public.daily_menu_options FOR SELECT
TO authenticated
USING (weekly_menu_id IN (
    SELECT id FROM public.weekly_menus WHERE organization_id IN (
        SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
    )
));

DROP POLICY IF EXISTS "Nutritionists and Adms can manage daily menu options" ON public.daily_menu_options;
CREATE POLICY "Nutritionists and Adms can manage daily menu options"
ON public.daily_menu_options FOR ALL
TO authenticated
USING (weekly_menu_id IN (
    SELECT id FROM public.weekly_menus WHERE organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
    )
));

-- Player Menu Selections
DROP POLICY IF EXISTS "Users can view menu selections in their org" ON public.player_menu_selections;
CREATE POLICY "Users can view menu selections in their org"
ON public.player_menu_selections FOR SELECT
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
));

DROP POLICY IF EXISTS "Players can manage their own menu selections" ON public.player_menu_selections;
CREATE POLICY "Players can manage their own menu selections"
ON public.player_menu_selections FOR ALL
TO authenticated
USING (player_id IN (
    SELECT id FROM public.players WHERE user_id = auth.uid()
))
WITH CHECK (player_id IN (
    SELECT id FROM public.players WHERE user_id = auth.uid()
));

DROP POLICY IF EXISTS "Nutritionists and Adms can manage all menu selections" ON public.player_menu_selections;
CREATE POLICY "Nutritionists and Adms can manage all menu selections"
ON public.player_menu_selections FOR ALL
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members 
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
));

-- Updated At Triggers
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_nutrition_supplements_updated_at') THEN
        CREATE TRIGGER update_nutrition_supplements_updated_at BEFORE UPDATE ON public.nutrition_supplements FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_hydration_logs_updated_at') THEN
        CREATE TRIGGER update_hydration_logs_updated_at BEFORE UPDATE ON public.hydration_logs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_weekly_menus_updated_at') THEN
        CREATE TRIGGER update_weekly_menus_updated_at BEFORE UPDATE ON public.weekly_menus FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_daily_menu_options_updated_at') THEN
        CREATE TRIGGER update_daily_menu_options_updated_at BEFORE UPDATE ON public.daily_menu_options FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_player_menu_selections_updated_at') THEN
        CREATE TRIGGER update_player_menu_selections_updated_at BEFORE UPDATE ON public.player_menu_selections FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;
