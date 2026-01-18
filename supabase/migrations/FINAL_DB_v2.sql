-- FINAL DB FIX v2
-- Execute this script in Supabase SQL Editor to restore full functionality

-- 1. Create Incidents Table (if missing)
CREATE TABLE IF NOT EXISTS public.incidents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('illness', 'injury', 'discomfort', 'treatment_request', 'training_request', 'other')),
    title VARCHAR(100) NOT NULL,
    description TEXT,
    priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- 2. Create RPE Logs Table (if missing)
CREATE TABLE IF NOT EXISTS public.rpe_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE,
    rpe_value INTEGER NOT NULL CHECK (rpe_value BETWEEN 1 AND 10),
    session_type VARCHAR(50) DEFAULT 'training',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Update columns for Load Monitoring (idempotent)
DO $$
BEGIN
    -- Add session_duration to rpe_logs if not exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'rpe_logs' AND column_name = 'session_duration') THEN
        ALTER TABLE public.rpe_logs ADD COLUMN session_duration integer DEFAULT 60;
    END IF;

    -- Add session_time to rpe_logs if not exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'rpe_logs' AND column_name = 'session_time') THEN
        ALTER TABLE public.rpe_logs ADD COLUMN session_time time DEFAULT '10:00:00';
    END IF;
END $$;

-- 4. Enable RLS and Policies (Upsert logic to avoid errors if they exist)
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rpe_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    -- Incidents Policies
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'incidents' AND policyname = 'Enable read access for all authenticated users') THEN
        CREATE POLICY "Enable read access for all authenticated users" ON public.incidents FOR SELECT TO authenticated USING (true);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'incidents' AND policyname = 'Enable insert access for all authenticated users') THEN
        CREATE POLICY "Enable insert access for all authenticated users" ON public.incidents FOR INSERT TO authenticated WITH CHECK (true);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'incidents' AND policyname = 'Enable update access for all authenticated users') THEN
        CREATE POLICY "Enable update access for all authenticated users" ON public.incidents FOR UPDATE TO authenticated USING (true);
    END IF;

    -- RPE Logs Policies
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'rpe_logs' AND policyname = 'Enable read access for all authenticated users') THEN
        CREATE POLICY "Enable read access for all authenticated users" ON public.rpe_logs FOR SELECT TO authenticated USING (true);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'rpe_logs' AND policyname = 'Enable insert access for all authenticated users') THEN
        CREATE POLICY "Enable insert access for all authenticated users" ON public.rpe_logs FOR INSERT TO authenticated WITH CHECK (true);
    END IF;
END $$;

-- 5. Wellness Unique Constraint (Safe apply)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wellness_logs_player_date_key') THEN
        -- Attempt to add constraint (ignoring duplicates might fail, but this is best effort via script)
        ALTER TABLE public.wellness_logs ADD CONSTRAINT wellness_logs_player_date_key UNIQUE (player_id, log_date);
    END IF;
EXCEPTION
    WHEN unique_violation THEN
        RAISE NOTICE 'Duplicate entries exist in wellness_logs, cannot apply unique constraint automatically. Please clean up duplicates manually.';
    WHEN OTHERS THEN
        NULL;
END $$;
