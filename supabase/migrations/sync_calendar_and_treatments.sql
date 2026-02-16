-- 1. Ensure columns exist for linking
ALTER TABLE calendar_events ADD COLUMN IF NOT EXISTS treatment_id UUID;
ALTER TABLE treatments ADD COLUMN IF NOT EXISTS event_id UUID;

-- 2. Trigger for TREATMENTS -> CALENDAR
CREATE OR REPLACE FUNCTION sync_treatment_to_calendar()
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
            treatment_id,
            staff_id,
            organization_id
        ) VALUES (
            'physiotherapy', -- Both lesion and preventivo are physiotherapy (RED)
            NEW.technique || ' - ' || NEW.body_zone,
            NEW.notes,
            NEW.treatment_date,
            NEW.treatment_time,
            NEW.duration,
            NEW.player_id,
            NEW.id,
            NEW.fisio_id,
            NEW.organization_id
        ) RETURNING id INTO NEW.event_id;
        
        -- Update the treatment with the event_id
        UPDATE treatments SET event_id = NEW.event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        -- Update or Insert if missing
        UPDATE calendar_events SET
            event_type = 'physiotherapy',
            title = NEW.technique || ' - ' || NEW.body_zone,
            description = NEW.notes,
            event_date = NEW.treatment_date,
            event_time = NEW.treatment_time,
            duration = NEW.duration,
            player_id = NEW.player_id,
            staff_id = NEW.fisio_id,
            organization_id = NEW.organization_id,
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
                staff_id,
                organization_id
            ) VALUES (
                'physiotherapy',
                NEW.technique || ' - ' || NEW.body_zone,
                NEW.notes,
                NEW.treatment_date,
                NEW.treatment_time,
                NEW.duration,
                NEW.player_id,
                NEW.id,
                NEW.fisio_id,
                NEW.organization_id
            );
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM calendar_events WHERE treatment_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Trigger for CALENDAR -> TREATMENTS
CREATE OR REPLACE FUNCTION sync_calendar_to_treatment()
RETURNS TRIGGER AS $$
BEGIN
    -- Prevent infinite loops
    IF (pg_trigger_depth() > 1) THEN
        RETURN NEW;
    END IF;

    -- Only sync physiotherapy and prevention
    IF (NEW.event_type NOT IN ('physiotherapy', 'prevention')) THEN
        -- If it was a synced event and type changed, delete treatment
        IF (TG_OP = 'UPDATE' AND OLD.event_type IN ('physiotherapy', 'prevention')) THEN
             DELETE FROM treatments WHERE id = OLD.treatment_id;
        END IF;
        RETURN NEW;
    END IF;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO treatments (
            player_id,
            fisio_id,
            treatment_date,
            treatment_time,
            duration,
            treatment_type,
            technique,
            body_zone,
            notes,
            event_id,
            organization_id
        ) VALUES (
            NEW.player_id,
            NEW.created_by,
            NEW.event_date,
            NEW.event_time,
            NEW.duration,
            CASE WHEN NEW.event_type = 'physiotherapy' THEN 'lesion' ELSE 'preventivo' END,
            COALESCE(NEW.title, 'Tratamiento'),
            'General',
            NEW.description,
            NEW.id,
            NEW.organization_id
        ) RETURNING id INTO NEW.treatment_id;
        
        -- Link back
        UPDATE calendar_events SET treatment_id = NEW.treatment_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE treatments SET
            player_id = NEW.player_id,
            treatment_date = NEW.event_date,
            treatment_time = NEW.event_time,
            duration = NEW.duration,
            treatment_type = CASE WHEN NEW.event_type = 'physiotherapy' THEN 'lesion' ELSE 'preventivo' END,
            notes = NEW.description,
            technique = COALESCE(NEW.title, technique),
            organization_id = NEW.organization_id
        WHERE event_id = NEW.id;
        
        IF NOT FOUND THEN
             INSERT INTO treatments (
                player_id,
                fisio_id,
                treatment_date,
                treatment_time,
                duration,
                treatment_type,
                technique,
                body_zone,
                notes,
                event_id,
                organization_id
            ) VALUES (
                NEW.player_id,
                NEW.created_by,
                NEW.event_date,
                NEW.event_time,
                NEW.duration,
                CASE WHEN NEW.event_type = 'physiotherapy' THEN 'lesion' ELSE 'preventivo' END,
                COALESCE(NEW.title, 'Tratamiento'),
                'General',
                NEW.description,
                NEW.id,
                NEW.organization_id
            ) RETURNING id INTO NEW.treatment_id;
            
            -- Keep link
            UPDATE calendar_events SET treatment_id = NEW.treatment_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM treatments WHERE event_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Create Triggers
DROP TRIGGER IF EXISTS tr_sync_treatment_to_calendar ON treatments;
CREATE TRIGGER tr_sync_treatment_to_calendar
AFTER INSERT OR UPDATE OR DELETE ON treatments
FOR EACH ROW EXECUTE FUNCTION sync_treatment_to_calendar();

DROP TRIGGER IF EXISTS tr_sync_calendar_to_treatment ON calendar_events;
CREATE TRIGGER tr_sync_calendar_to_treatment
AFTER INSERT OR UPDATE OR DELETE ON calendar_events
FOR EACH ROW EXECUTE FUNCTION sync_calendar_to_treatment();
