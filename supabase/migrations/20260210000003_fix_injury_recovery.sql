-- Ensure table exists
CREATE TABLE IF NOT EXISTS public.injury_recovery_daily (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    injury_id UUID NOT NULL REFERENCES public.injuries(id) ON DELETE CASCADE,
    recovery_date DATE NOT NULL,
    recovery_percentage INTEGER NOT NULL CHECK (recovery_percentage >= 0 AND recovery_percentage <= 100),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    UNIQUE(injury_id, recovery_date)
);

-- Enable RLS
ALTER TABLE public.injury_recovery_daily ENABLE ROW LEVEL SECURITY;

-- Index
CREATE INDEX IF NOT EXISTS idx_injury_recovery_daily_injury ON public.injury_recovery_daily(injury_id);

-- Policies
DROP POLICY IF EXISTS "injury_recovery_view" ON public.injury_recovery_daily;
CREATE POLICY "injury_recovery_view" ON public.injury_recovery_daily
FOR SELECT TO authenticated
USING (
    organization_id = (SELECT current_organization_id FROM profiles WHERE id = auth.uid())
);

DROP POLICY IF EXISTS "injury_recovery_insert" ON public.injury_recovery_daily;
CREATE POLICY "injury_recovery_insert" ON public.injury_recovery_daily
FOR INSERT TO authenticated
WITH CHECK (
    organization_id = (SELECT current_organization_id FROM profiles WHERE id = auth.uid())
);

DROP POLICY IF EXISTS "injury_recovery_update" ON public.injury_recovery_daily;
CREATE POLICY "injury_recovery_update" ON public.injury_recovery_daily
FOR UPDATE TO authenticated
USING (
    organization_id = (SELECT current_organization_id FROM profiles WHERE id = auth.uid())
);

DROP POLICY IF EXISTS "injury_recovery_delete" ON public.injury_recovery_daily;
CREATE POLICY "injury_recovery_delete" ON public.injury_recovery_daily
FOR DELETE TO authenticated
USING (
    organization_id = (SELECT current_organization_id FROM profiles WHERE id = auth.uid())
);
