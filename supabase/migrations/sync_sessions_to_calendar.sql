-- 1. Ensure columns exist for linking sessions
ALTER TABLE calendar_events ADD COLUMN IF NOT EXISTS session_id UUID;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS event_id UUID;

-- 2. Trigger for SESSIONS -> CALENDAR
CREATE OR REPLACE FUNCTION sync_session_to_calendar()
RETURNS TRIGGER AS $$
BEGIN
    -- Prevent infinite loops
    IF (pg_trigger_depth() > 1) THEN
        RETURN NEW;
    END IF;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO calendar_events (
            event_type,
            title,
            description,
            event_date,
            event_time,
            duration,
            player_id,
            session_id,
            staff_id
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
            NEW.staff_id
        ) RETURNING id INTO NEW.event_id;
        
        UPDATE sessions SET event_id = NEW.event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        -- Update or Insert if missing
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
                event_type,
                title,
                description,
                event_date,
                event_time,
                duration,
                player_id,
                session_id,
                staff_id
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
                NEW.staff_id
            );
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM calendar_events WHERE session_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Create Trigger
DROP TRIGGER IF EXISTS tr_sync_session_to_calendar ON sessions;
CREATE TRIGGER tr_sync_session_to_calendar
AFTER INSERT OR UPDATE OR DELETE ON sessions
FOR EACH ROW EXECUTE FUNCTION sync_session_to_calendar();
