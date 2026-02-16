
-- Create Wellness Logs (Missing table)
CREATE TABLE IF NOT EXISTS public.wellness_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    sleep_quality INTEGER CHECK (sleep_quality BETWEEN 1 AND 10), -- Using 1-10 to be safe, constraints can be tightened later
    fatigue INTEGER CHECK (fatigue BETWEEN 1 AND 10),
    muscle_soreness INTEGER CHECK (muscle_soreness BETWEEN 1 AND 10),
    stress INTEGER CHECK (stress BETWEEN 1 AND 10),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(player_id, log_date)
);

ALTER TABLE public.wellness_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public wellness access" ON public.wellness_logs FOR SELECT USING (true);
