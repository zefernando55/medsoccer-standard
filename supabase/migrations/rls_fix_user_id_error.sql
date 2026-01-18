-- FIX: Column "user_id" does not exist in staff table
-- Redefining triggers to use only 'id' for staff lookup

CREATE OR REPLACE FUNCTION sync_treatment_to_calendar()
RETURNS TRIGGER AS $$
DECLARE 
    v_staff_id UUID;
    v_created_by UUID;
BEGIN
    -- Prevent infinite loops
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Safely get created_by (auth.uid() might be null in some contexts)
    BEGIN
        SELECT id INTO v_created_by FROM profiles WHERE id = auth.uid();
    EXCEPTION WHEN OTHERS THEN v_created_by := NULL;
    END;

    -- Look up staff_id. We only check by 'id' as 'user_id' column doesn't exist in staff.
    -- If NEW.fisio_id is a profile_id that matches a staff entry id, this will work.
    SELECT id INTO v_staff_id FROM staff WHERE id = NEW.fisio_id LIMIT 1;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, treatment_id, staff_id, created_by
        ) VALUES (
            'physiotherapy',
            NEW.technique || ' - ' || NEW.body_zone,
            NEW.notes,
            NEW.treatment_date,
            NEW.treatment_time,
            NEW.duration,
            NEW.player_id,
            NEW.id,
            v_staff_id,
            COALESCE(v_created_by, NEW.fisio_id)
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
        
        IF NOT FOUND THEN
             INSERT INTO calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, treatment_id, staff_id, created_by
            ) VALUES (
                'physiotherapy',
                NEW.technique || ' - ' || NEW.body_zone,
                NEW.notes,
                NEW.treatment_date,
                NEW.treatment_time,
                NEW.duration,
                NEW.player_id,
                NEW.id,
                v_staff_id,
                COALESCE(v_created_by, NEW.fisio_id)
            );
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM calendar_events WHERE treatment_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION sync_session_to_calendar()
RETURNS TRIGGER AS $$
DECLARE 
    v_staff_id UUID;
    v_created_by UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    BEGIN
        SELECT id INTO v_created_by FROM profiles WHERE id = auth.uid();
    EXCEPTION WHEN OTHERS THEN v_created_by := NULL;
    END;

    -- Fix: Removed check for user_id column
    SELECT id INTO v_staff_id FROM staff WHERE id = NEW.staff_id LIMIT 1;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, session_id, staff_id, created_by
        ) VALUES (
            CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
            COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
            NEW.observations,
            NEW.session_date,
            COALESCE(NEW.session_time, '10:00:00'),
            NEW.duration_minutes,
            NEW.player_id,
            NEW.id,
            v_staff_id,
            COALESCE(v_created_by, NEW.staff_id)
        ) RETURNING id INTO NEW.event_id;
        
        UPDATE sessions SET event_id = NEW.event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE calendar_events SET
            event_type = CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
            title = COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
            description = NEW.observations,
            event_date = NEW.session_date,
            event_time = COALESCE(NEW.session_time, '10:00:00'),
            duration = NEW.duration_minutes,
            player_id = NEW.player_id,
            staff_id = v_staff_id,
            updated_at = NOW()
        WHERE session_id = NEW.id;
    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM calendar_events WHERE session_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
