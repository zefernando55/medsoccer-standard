-- External Load Tables (GPS/Wearables)
-- Stores physical performance data from external providers (Catapult, StatsSports, GPEXE, etc.)

CREATE TABLE IF NOT EXISTS public.external_load (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE NOT NULL,
    session_date DATE NOT NULL,
    session_type TEXT, -- 'Training', 'Match', 'Rehab'
    provider TEXT, -- 'Catapult', 'StatsSports', etc.
    
    -- Volume Metrics
    total_distance NUMERIC, -- meters
    duration_min NUMERIC,
    
    -- Intensity Metrics
    high_speed_running_distance NUMERIC, -- > 19.8 km/h or custom threshold
    sprint_distance NUMERIC, -- > 25.2 km/h
    number_of_sprints INTEGER,
    max_speed NUMERIC, -- km/h
    
    -- Mechanical Load
    accelerations_count INTEGER, -- High intensity accels
    decelerations_count INTEGER, -- High intensity decels
    player_load NUMERIC, -- Accumulated tri-axial accel
    metabolic_power_avg NUMERIC,
    
    -- Heart Rate (if available)
    hr_max INTEGER,
    hr_avg INTEGER,
    time_in_red_zone_min NUMERIC,
    
    -- Custom/Raw data
    raw_data JSONB,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.external_load ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "Enable read for authenticated users" ON public.external_load;
CREATE POLICY "Enable read for authenticated users" ON public.external_load
    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Enable insert for authenticated users" ON public.external_load;
CREATE POLICY "Enable insert for authenticated users" ON public.external_load
    FOR INSERT TO authenticated WITH CHECK (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ext_load_player ON public.external_load(player_id);
CREATE INDEX IF NOT EXISTS idx_ext_load_date ON public.external_load(date);
