-- Fix team training visibility for all players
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
        is_team_event,
        created_by
    ) VALUES (
        'team_training',
        p_title,
        p_description,
        p_event_date,
        p_event_time,
        p_duration,
        p_location,
        TRUE,
        p_created_by
    ) RETURNING id INTO v_parent_event_id;

    -- Create child events for ALL non-deleted players
    FOR v_player IN 
        SELECT p.id 
        FROM players p
        WHERE p.deleted_at IS NULL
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
            is_team_event,
            created_by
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
            FALSE,
            p_created_by
        );
    END LOOP;

    RETURN v_parent_event_id;
END;
$$ LANGUAGE plpgsql;
