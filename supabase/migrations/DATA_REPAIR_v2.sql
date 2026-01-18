-- DATA REPAIR SCRIPT
-- 1. Fix Treatment colors (Force Red)
UPDATE calendar_events SET event_type = 'physiotherapy' WHERE treatment_id IS NOT NULL;

-- 2. Link 'Jugador Test' to existing Team Events
-- First, find team events that Jugador Test is missing
INSERT INTO calendar_events (
    event_type, title, description, event_date, event_time, 
    duration, location, player_id, is_team_event, parent_event_id, 
    created_by, staff_id
)
SELECT 
    ce.event_type, ce.title, ce.description, ce.event_date, ce.event_time, 
    ce.duration, ce.location, '323a0f7f-6092-46e6-99f8-485781e27111', false, ce.id, 
    ce.created_by, ce.staff_id
FROM calendar_events ce
WHERE ce.is_team_event = true 
AND ce.parent_event_id IS NULL
AND NOT EXISTS (
    SELECT 1 FROM calendar_events child 
    WHERE child.parent_event_id = ce.id 
    AND child.player_id = '323a0f7f-6092-46e6-99f8-485781e27111'
);

-- 3. Fix potential RLS issues or missing columns (Ensuring RPE is nullable)
ALTER TABLE sessions ALTER COLUMN rpe DROP NOT NULL;

-- 4. Re-apply the trigger but even more explicitly
CREATE OR REPLACE FUNCTION sync_treatment_to_calendar()
RETURNS TRIGGER AS $$
DECLARE 
    v_staff_id UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Look up staff_id
    SELECT id INTO v_staff_id FROM staff WHERE user_id = NEW.fisio_id OR id = NEW.fisio_id LIMIT 1;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, treatment_id, staff_id, created_by
        ) VALUES (
            'physiotherapy', -- RED
            NEW.technique || ' - ' || NEW.body_zone,
            NEW.notes,
            NEW.treatment_date,
            NEW.treatment_time,
            NEW.duration,
            NEW.player_id,
            NEW.id,
            v_staff_id,
            NEW.fisio_id
        ) RETURNING id INTO NEW.event_id;
        
        UPDATE treatments SET event_id = NEW.event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE calendar_events SET
            event_type = 'physiotherapy',
            title = NEW.technique || ' - ' || NEW.body_zone,
            description = NEW.notes,
            event_date = NEW.treatment_date,
            event_time = NEW.treatment_time,
            duration = NEW.duration,
            player_id = NEW.player_id,
            staff_id = v_staff_id,
            updated_at = NOW()
        WHERE treatment_id = NEW.id;
    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM calendar_events WHERE treatment_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
