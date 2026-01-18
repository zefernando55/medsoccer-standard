-- Create Incidents Table
CREATE TABLE IF NOT EXISTS incidents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('illness', 'injury', 'discomfort', 'treatment_request', 'training_request', 'other')),
    title VARCHAR(100) NOT NULL, -- Short title derived from type
    description TEXT,
    priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- Create RPE Logs Table
CREATE TABLE IF NOT EXISTS rpe_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID REFERENCES players(id) ON DELETE CASCADE,
    rpe_value INTEGER NOT NULL CHECK (rpe_value BETWEEN 1 AND 10),
    session_type VARCHAR(50) DEFAULT 'training', -- 'training', 'match', 'gym'
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS (Security) - Ideally we would add policies but for now just enabling table
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE rpe_logs ENABLE ROW LEVEL SECURITY;

-- Simple Policies for authenticated users (assuming authenticated can read/write all for this MVP)
CREATE POLICY "Enable read access for all authenticated users" ON incidents FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable insert access for all authenticated users" ON incidents FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Enable update access for all authenticated users" ON incidents FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Enable read access for all authenticated users" ON rpe_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable insert access for all authenticated users" ON rpe_logs FOR INSERT TO authenticated WITH CHECK (true);
