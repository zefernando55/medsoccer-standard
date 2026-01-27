-- VALD Performance Tables
-- Stores high-precision data from VALD platforms (ForceFrame, DynaMo, ForceDecks)

CREATE TABLE IF NOT EXISTS public.vald_tests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE NOT NULL,
    test_date DATE NOT NULL,
    test_time TIME,
    device TEXT NOT NULL, -- 'ForceFrame', 'DynaMo', 'ForceDecks', 'NordBord'
    test_type TEXT NOT NULL, -- 'Strength', 'ROM', 'Jump'
    movement TEXT, -- 'Hip Flexion', 'Dorsiflexion', etc.
    position TEXT,
    direction TEXT, -- 'Pull', 'Squeeze'
    
    -- Common Metrics
    left_value NUMERIC, -- Max Force (N) or Max ROM (°)
    right_value NUMERIC,
    neutral_value NUMERIC,
    imbalance_pct NUMERIC,
    
    -- Specific Metrics (Optional depending on test)
    left_avg NUMERIC,
    right_avg NUMERIC,
    left_rfd NUMERIC, -- Rate of Force Development
    right_rfd NUMERIC,
    left_impulse NUMERIC,
    right_impulse NUMERIC,
    
    -- High Detail Metrics (Stored as JSON to keep table manageable)
    -- Includes RFD at 50ms, 100ms, etc., and other platform-specific data
    raw_metrics JSONB,
    
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.vald_tests ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "Enable read for authenticated users" ON public.vald_tests;
CREATE POLICY "Enable read for authenticated users" ON public.vald_tests
    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Enable insert for authenticated users" ON public.vald_tests;
CREATE POLICY "Enable insert for authenticated users" ON public.vald_tests
    FOR INSERT TO authenticated WITH CHECK (true);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_vald_player ON public.vald_tests(player_id);
CREATE INDEX IF NOT EXISTS idx_vald_date ON public.vald_tests(test_date);
CREATE INDEX IF NOT EXISTS idx_vald_device ON public.vald_tests(device);
