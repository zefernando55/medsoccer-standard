-- Final fix for calendar events foreign key and trigger synchronization
-- 1. Drop and recreate the constraint with ON DELETE SET NULL and ensure it's not strictly enforced during insertion if not verified
ALTER TABLE calendar_events DROP CONSTRAINT IF EXISTS calendar_events_created_by_fkey;
ALTER TABLE calendar_events ADD CONSTRAINT calendar_events_created_by_fkey 
FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

-- 2. Improved Trigger for SESSIONS -> CALENDAR
CREATE OR REPLACE FUNCTION sync_session_to_calendar()
RETURNS TRIGGER AS $$
DECLARE
    v_created_by UUID;
BEGIN
    -- Prevent infinite loops
    IF (pg_trigger_depth() > 1) THEN
        RETURN NEW;
    END IF;

    -- Safely get the current user ID if it exists in profiles
    -- We use a direct SELECT to be 100% sure the FK won't fail
    BEGIN
        SELECT id INTO v_created_by FROM profiles WHERE id = auth.uid();
    EXCEPTION WHEN OTHERS THEN
        v_created_by := NULL;
    END;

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
            created_by,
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
            v_created_by,
            NEW.staff_id
        ) RETURNING id INTO NEW.event_id;
        
        -- Update the internal link in sessions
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
                event_type,
                title,
                description,
                event_date,
                event_time,
                duration,
                player_id,
                session_id,
                created_by,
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
                v_created_by,
                NEW.staff_id
            );
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM calendar_events WHERE session_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Improved Trigger for TREATMENTS -> CALENDAR
CREATE OR REPLACE FUNCTION sync_treatment_to_calendar()
RETURNS TRIGGER AS $$
DECLARE
    v_created_by UUID;
BEGIN
    -- Prevent infinite loops
    IF (pg_trigger_depth() > 1) THEN
        RETURN NEW;
    END IF;

    -- Safely get the current user ID if it exists in profiles
    BEGIN
        SELECT id INTO v_created_by FROM profiles WHERE id = auth.uid();
    EXCEPTION WHEN OTHERS THEN
        v_created_by := NULL;
    END;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO calendar_events (
            event_type,
            title,
            description,
            event_date,
            event_time,
            duration,
            player_id,
            treatment_id,
            created_by,
            staff_id
        ) VALUES (
            'physiotherapy', -- All treatments (lesion/preventive) are red
            NEW.technique || ' - ' || NEW.body_zone,
            NEW.notes,
            NEW.treatment_date,
            NEW.treatment_time,
            NEW.duration,
            NEW.player_id,
            NEW.id,
            v_created_by,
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
            staff_id = NEW.fisio_id,
            updated_at = NOW()
        WHERE treatment_id = NEW.id;
        
        IF NOT FOUND THEN
             INSERT INTO calendar_events (
                event_type,
                title,
                description,
                event_date,
                event_time,
                duration,
                player_id,
                treatment_id,
                created_by,
                staff_id
            ) VALUES (
                'physiotherapy',
                NEW.technique || ' - ' || NEW.body_zone,
                NEW.notes,
                NEW.treatment_date,
                NEW.treatment_time,
                NEW.duration,
                NEW.player_id,
                NEW.id,
                v_created_by,
                NEW.fisio_id
            );
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM calendar_events WHERE treatment_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Re-sync existing records to ensure they appear in the calendar
-- We trigger an update on all treatments and sessions to force synchronization
UPDATE treatments SET updated_at = NOW() WHERE event_id IS NULL;
UPDATE sessions SET updated_at = NOW() WHERE event_id IS NULL;
