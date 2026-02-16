-- Calendar Events System
-- Supports 5 event types: physiotherapy, prevention, readaptation, team_training, event

-- Drop existing policies if they exist (Comentado porque falla si la tabla no existe)
-- DROP POLICY IF EXISTS "Enable all for authenticated users" ON calendar_events;

-- Drop existing function if exists
DROP FUNCTION IF EXISTS create_team_training_event(TEXT, TEXT, DATE, TIME, INTEGER, TEXT, UUID);

-- Drop existing table if exists (be careful with this in production!)
-- Comment this line if you want to preserve existing data
-- DROP TABLE IF EXISTS calendar_events CASCADE;

CREATE TABLE IF NOT EXISTS calendar_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type TEXT NOT NULL CHECK (event_type IN ('physiotherapy', 'prevention', 'readaptation', 'team_training', 'event')),
    title TEXT NOT NULL,
    description TEXT,
    event_date DATE NOT NULL,
    event_time TIME,
    duration INTEGER, -- minutos
    location TEXT,
    
    -- Para eventos individuales
    player_id UUID REFERENCES players(id) ON DELETE CASCADE,
    
    -- Para entrenamientos de equipo (se crea un registro por jugador)
    is_team_event BOOLEAN DEFAULT FALSE,
    parent_event_id UUID REFERENCES calendar_events(id) ON DELETE CASCADE,
    
    created_by UUID REFERENCES profiles(id),
    staff_id UUID REFERENCES staff(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    -- Constraint: eventos individuales deben tener player_id
    CONSTRAINT individual_event_has_player CHECK (
        (is_team_event = TRUE AND parent_event_id IS NULL) OR
        (is_team_event = FALSE AND player_id IS NOT NULL)
    )
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_calendar_events_date ON calendar_events(event_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_calendar_events_player ON calendar_events(player_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_calendar_events_type ON calendar_events(event_type) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_calendar_events_parent ON calendar_events(parent_event_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_calendar_events_team ON calendar_events(is_team_event) WHERE deleted_at IS NULL;

-- Row Level Security
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable all for authenticated users" ON calendar_events
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_calendar_events_updated_at ON calendar_events;

DROP TRIGGER IF EXISTS update_calendar_events_updated_at ON calendar_events; CREATE TRIGGER update_calendar_events_updated_at BEFORE UPDATE ON calendar_events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to create team training event
CREATE OR REPLACE FUNCTION create_team_training_event(
    p_title TEXT,
    p_description TEXT,
    p_event_date DATE,
    p_event_time TIME,
    p_duration INTEGER,
    p_location TEXT,
    p_created_by UUID
) RETURNS UUID AS $$
DECLARE
    v_parent_event_id UUID;
    v_player RECORD;
BEGIN
    -- Create parent event
    INSERT INTO calendar_events (
        event_type,
        title,
        description,
        event_date,
        event_time,
        duration,
        location,
        is_team_event
    ) VALUES (
        'team_training',
        p_title,
        p_description,
        p_event_date,
        p_event_time,
        p_duration,
        p_location,
        TRUE
    ) RETURNING id INTO v_parent_event_id;

    -- Create child events for all available players
    FOR v_player IN 
        SELECT p.id 
        FROM players p
        WHERE p.deleted_at IS NULL
        AND NOT EXISTS (
            SELECT 1 
            FROM injuries i 
            WHERE i.player_id = p.id 
            AND i.deleted_at IS NULL
            AND i.competitive_discharge_date IS NULL
        )
    LOOP
        INSERT INTO calendar_events (
            event_type,
            title,
            description,
            event_date,
            event_time,
            duration,
            location,
            player_id,
            parent_event_id,
            is_team_event
        ) VALUES (
            'team_training',
            p_title,
            p_description,
            p_event_date,
            p_event_time,
            p_duration,
            p_location,
            v_player.id,
            v_parent_event_id,
            FALSE
        );
    END LOOP;

    RETURN v_parent_event_id;
END;
$$ LANGUAGE plpgsql;


