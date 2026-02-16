
-- Treatments (Missing table)
CREATE TABLE IF NOT EXISTS public.treatments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID REFERENCES public.players(id),
    fisio_id UUID, -- Can be staff_id or user_id, leaving loose for now to prevent FK errors
    treatment_date DATE,
    treatment_time TIME,
    duration INTEGER,
    technique TEXT,
    body_zone TEXT,
    notes TEXT,
    event_id UUID, -- Will adhere FK later if needed, or in create_calendar_events
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

ALTER TABLE public.treatments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public treatments access" ON public.treatments FOR SELECT USING (true);
