-- Create table for tracking supplement intake completion
CREATE TABLE IF NOT EXISTS public.nutrition_intake_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    pauta_id UUID NOT NULL REFERENCES public.nutrition_supplements(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    completed BOOLEAN DEFAULT FALSE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(player_id, pauta_id, date)
);

-- Index for better performance
CREATE INDEX IF NOT EXISTS idx_nutrition_intake_logs_date ON public.nutrition_intake_logs(date);
CREATE INDEX IF NOT EXISTS idx_nutrition_intake_logs_player ON public.nutrition_intake_logs(player_id);

-- Enable RLS
ALTER TABLE public.nutrition_intake_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "Users can view intake logs in their org" ON public.nutrition_intake_logs;
CREATE POLICY "Users can view intake logs in their org"
ON public.nutrition_intake_logs FOR SELECT
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
));

DROP POLICY IF EXISTS "Nutritionists and Adms can manage intake logs" ON public.nutrition_intake_logs;
CREATE POLICY "Nutritionists and Adms can manage intake logs"
ON public.nutrition_intake_logs FOR ALL
TO authenticated
USING (organization_id IN (
    SELECT organization_id FROM public.organization_members 
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin', 'nutricionista')
));

-- Trigger for updated_at
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_nutrition_intake_logs_updated_at') THEN
        CREATE TRIGGER update_nutrition_intake_logs_updated_at 
        BEFORE UPDATE ON public.nutrition_intake_logs 
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;
