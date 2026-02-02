-- Dynamic Strength Tests Migration
-- 1. Table for test types (names)
CREATE TABLE IF NOT EXISTS public.performance_test_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL, -- 'max_strength', 'isometric', etc.
    preferred_mode TEXT DEFAULT 'bilateral', -- 'bilateral', 'unilateral'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Table for test results
CREATE TABLE IF NOT EXISTS public.performance_test_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE NOT NULL,
    assessment_date DATE NOT NULL,
    test_type_name TEXT NOT NULL, -- Storing name directly for easier lookup if type is deleted
    category TEXT NOT NULL, -- 'max_strength', 'isometric'
    is_unilateral BOOLEAN DEFAULT FALSE,
    value_left NUMERIC,
    value_right NUMERIC,
    value_bilateral NUMERIC,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.performance_test_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_test_results ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Enable all for authenticated users" ON public.performance_test_types FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for authenticated users" ON public.performance_test_results FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_perf_results_player ON public.performance_test_results(player_id);
CREATE INDEX IF NOT EXISTS idx_perf_results_date ON public.performance_test_results(assessment_date);

-- Insert some defaults
INSERT INTO public.performance_test_types (name, category, preferred_mode) VALUES
('Sentadilla (Squat)', 'max_strength', 'bilateral'),
('Press de Banca', 'max_strength', 'bilateral'),
('Peso Muerto', 'max_strength', 'bilateral'),
('Extensión de Cadera', 'isometric', 'unilateral'),
('Extensión de Rodilla', 'isometric', 'unilateral'),
('Aducción de Cadera', 'isometric', 'unilateral')
ON CONFLICT (name) DO NOTHING;
