-- FINAL CALENDAR & PLAYER LINKAGE REPAIR
-- This script fixes:
-- 1. Foreign Key Violations (Profile IDs vs Staff IDs)
-- 2. Blue Treatments (Ensures physiotherapy type)
-- 3. Player Linkage (Fixes Jugador Test user_id)

-- 1. Fix Jugador Test linkage
UPDATE players 
SET user_id = id 
WHERE name = 'Jugador Test' AND user_id IS NULL;

-- 2. Ensure calendar_events.created_by FK is not blocking
ALTER TABLE calendar_events DROP CONSTRAINT IF EXISTS calendar_events_created_by_fkey;
ALTER TABLE calendar_events ADD CONSTRAINT calendar_events_created_by_fkey 
FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

-- 3. Redefine synchronization functions to be robust against FK errors
CREATE OR REPLACE FUNCTION sync_treatment_to_calendar()
RETURNS TRIGGER AS $$
DECLARE 
    v_staff_id UUID;
    v_created_by UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Safely get created_by
    BEGIN
        SELECT id INTO v_created_by FROM profiles WHERE id = auth.uid();
    EXCEPTION WHEN OTHERS THEN v_created_by := NULL;
    END;

    -- Look up staff_id if fisio_id is actually a profile_id
    SELECT id INTO v_staff_id FROM staff WHERE user_id = NEW.fisio_id OR id = NEW.fisio_id LIMIT 1;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, treatment_id, staff_id, created_by
        ) VALUES (
            'physiotherapy', -- ALWAYS RED
            NEW.technique || ' - ' || NEW.body_zone,
            NEW.notes,
            NEW.treatment_date,
            NEW.treatment_time,
            NEW.duration,
            NEW.player_id,
            NEW.id,
            v_staff_id, -- Mapped safely
            v_created_by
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
                v_created_by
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

    SELECT id INTO v_staff_id FROM staff WHERE user_id = NEW.staff_id OR id = NEW.staff_id LIMIT 1;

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
            v_created_by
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

-- 4. MASS DATA REPAIR
-- Fix event types
UPDATE calendar_events SET event_type = 'physiotherapy' WHERE treatment_id IS NOT NULL;
UPDATE calendar_events ce
SET event_type = 'readaptation'
FROM sessions s
WHERE ce.session_id = s.id AND s.session_type = 'readaptation';
UPDATE calendar_events ce
SET event_type = 'prevention'
FROM sessions s
WHERE ce.session_id = s.id AND s.session_type != 'readaptation';

-- Fix staff_id in calendar_events (Move invalid staff_ids to created_by or null)
UPDATE calendar_events ce
SET staff_id = NULL, created_by = staff_id
WHERE staff_id IS NOT NULL 
AND NOT EXISTS (SELECT 1 FROM staff s WHERE s.id = ce.staff_id)
AND EXISTS (SELECT 1 FROM profiles p WHERE p.id = ce.staff_id);

-- Fix player links
UPDATE calendar_events ce
SET player_id = p.id
FROM players p
WHERE p.name = 'Jugador Test' AND ce.title ILIKE '%test%';
