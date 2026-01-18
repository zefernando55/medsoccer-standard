-- ULTIMATE CALENDAR SYNC FIX
-- This script ensures:
-- 1. All treatments are RED (physiotherapy)
-- 2. All sessions are BLUE (prevention) or ORANGE (readaptation)
-- 3. Deletions are correctly synced
-- 4. No timezone shifts

-- Drop existing triggers to avoid conflicts
DROP TRIGGER IF EXISTS tr_sync_treatment_to_calendar ON treatments;
DROP TRIGGER IF EXISTS tr_sync_session_to_calendar ON sessions;

-- 1. Correct Trigger for TREATMENTS -> CALENDAR
CREATE OR REPLACE FUNCTION sync_treatment_to_calendar()
RETURNS TRIGGER AS $$
DECLARE v_created_by UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;
    
    -- Get user safely
    BEGIN
        SELECT id INTO v_created_by FROM profiles WHERE id = auth.uid();
    EXCEPTION WHEN OTHERS THEN v_created_by := NULL;
    END;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, treatment_id, staff_id, created_by
        ) VALUES (
            'physiotherapy', -- ALWAYS RED
            NEW.technique || ' - ' || NEW.body_zone,
            NEW.notes,
            NEW.treatment_date::DATE, -- Ensure it's just the DATE part
            NEW.treatment_time,
            NEW.duration,
            NEW.player_id,
            NEW.id,
            NEW.fisio_id,
            v_created_by
        ) RETURNING id INTO NEW.event_id;
        
        UPDATE treatments SET event_id = NEW.event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE calendar_events SET
            event_type = 'physiotherapy',
            title = NEW.technique || ' - ' || NEW.body_zone,
            description = NEW.notes,
            event_date = NEW.treatment_date::DATE,
            event_time = NEW.treatment_time,
            duration = NEW.duration,
            player_id = NEW.player_id,
            staff_id = NEW.fisio_id,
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
                NEW.treatment_date::DATE,
                NEW.treatment_time,
                NEW.duration,
                NEW.player_id,
                NEW.id,
                NEW.fisio_id,
                v_created_by
            );
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM calendar_events WHERE treatment_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Correct Trigger for SESSIONS -> CALENDAR
CREATE OR REPLACE FUNCTION sync_session_to_calendar()
RETURNS TRIGGER AS $$
DECLARE v_created_by UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;
    
    BEGIN
        SELECT id INTO v_created_by FROM profiles WHERE id = auth.uid();
    EXCEPTION WHEN OTHERS THEN v_created_by := NULL;
    END;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, session_id, staff_id, created_by
        ) VALUES (
            CASE 
                WHEN NEW.session_type = 'readaptation' THEN 'readaptation'
                ELSE 'prevention' -- BLUE
            END,
            COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
            NEW.observations,
            NEW.session_date::DATE,
            COALESCE(NEW.session_time::TIME, '10:00:00'),
            NEW.duration_minutes,
            NEW.player_id,
            NEW.id,
            NEW.staff_id,
            v_created_by
        ) RETURNING id INTO NEW.event_id;
        
        UPDATE sessions SET event_id = NEW.event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE calendar_events SET
            event_type = CASE 
                WHEN NEW.session_type = 'readaptation' THEN 'readaptation'
                ELSE 'prevention'
            END,
            title = COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
            description = NEW.observations,
            event_date = NEW.session_date::DATE,
            event_time = COALESCE(NEW.session_time::TIME, '10:00:00'),
            duration = NEW.duration_minutes,
            player_id = NEW.player_id,
            staff_id = NEW.staff_id,
            updated_at = NOW()
        WHERE session_id = NEW.id;
        
        IF NOT FOUND THEN
             INSERT INTO calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, session_id, staff_id, created_by
            ) VALUES (
                CASE 
                    WHEN NEW.session_type = 'readaptation' THEN 'readaptation'
                    ELSE 'prevention'
                END,
                COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
                NEW.observations,
                NEW.session_date::DATE,
                COALESCE(NEW.session_time::TIME, '10:00:00'),
                NEW.duration_minutes,
                NEW.player_id,
                NEW.id,
                NEW.staff_id,
                v_created_by
            );
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM calendar_events WHERE session_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Rebind triggers
CREATE TRIGGER tr_sync_treatment_to_calendar
AFTER INSERT OR UPDATE OR DELETE ON treatments
FOR EACH ROW EXECUTE FUNCTION sync_treatment_to_calendar();

CREATE TRIGGER tr_sync_session_to_calendar
AFTER INSERT OR UPDATE OR DELETE ON sessions
FOR EACH ROW EXECUTE FUNCTION sync_session_to_calendar();

-- 3. MASS REPAIR: Update all existing events to correct colors and links
-- Fix treatments
UPDATE calendar_events ce
SET event_type = 'physiotherapy'
FROM treatments t
WHERE ce.treatment_id = t.id;

-- Fix sessions
UPDATE calendar_events ce
SET event_type = CASE WHEN s.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END
FROM sessions s
WHERE ce.session_id = s.id;

-- Ensure all training events created via RPC also have parent_event_id null handled correctly in display
-- (This is already handled by the query filter in web app)
