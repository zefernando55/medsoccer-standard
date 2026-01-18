-- Ensure UUID extension is available
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create sessions table
CREATE TABLE IF NOT EXISTS public.sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    injury_id UUID REFERENCES public.injuries(id) ON DELETE SET NULL,
    session_type TEXT NOT NULL CHECK (session_type IN ('readaptation', 'prevention')),
    session_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    duration_minutes INTEGER DEFAULT 60,
    rpe INTEGER CHECK (rpe BETWEEN 0 AND 10),
    intensity TEXT CHECK (intensity IN ('low', 'medium', 'high')),
    exercises TEXT,
    observations TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Row Level Security
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist to avoid conflicts on re-run
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.sessions;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.sessions;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.sessions;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.sessions;

-- Create Policies
CREATE POLICY "Enable read access for all authenticated users" ON public.sessions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable insert access for all authenticated users" ON public.sessions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Enable update access for all authenticated users" ON public.sessions FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Enable delete access for all authenticated users" ON public.sessions FOR DELETE TO authenticated USING (true);
