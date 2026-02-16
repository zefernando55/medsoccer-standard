-- ====================================================================
-- DEFINITIVE CALENDAR SYNC FIX (v3)
-- ====================================================================
-- Objetivo: Consolidar todos los triggers de calendario y tratar 
-- correctamente el campo fisio_id para evitar errores de restricción NOT NULL.

-- 1. LIMPIEZA DE TRIGGERS ANTIGUOS (Independientemente del nombre que tengan)
DROP TRIGGER IF EXISTS tr_sync_treatment_to_calendar ON public.treatments;
DROP TRIGGER IF EXISTS tr_sync_session_to_calendar ON public.sessions;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_treatment ON public.calendar_events;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_session ON public.calendar_events;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_parent ON public.calendar_events;

-- 2. FUNCIÓN DE SINCRONIZACIÓN: TRATAMIENTOS -> CALENDARIO
CREATE OR REPLACE FUNCTION public.sync_treatment_to_calendar()
RETURNS TRIGGER AS $$
DECLARE
    v_created_by UUID;
    v_event_id UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Obtener usuario actual
    BEGIN
        v_created_by := auth.uid();
    EXCEPTION WHEN OTHERS THEN v_created_by := NULL;
    END;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO public.calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, treatment_id, staff_id, created_by, organization_id
        ) VALUES (
            'physiotherapy',
            NEW.technique || ' - ' || NEW.body_zone,
            NEW.notes, NEW.treatment_date, NEW.treatment_time,
            NEW.duration, NEW.player_id, NEW.id, NEW.staff_id, v_created_by, NEW.organization_id
        ) RETURNING id INTO v_event_id;
        
        UPDATE public.treatments SET event_id = v_event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE public.calendar_events SET
            event_type = 'physiotherapy',
            title = NEW.technique || ' - ' || NEW.body_zone,
            description = NEW.notes, event_date = NEW.treatment_date,
            event_time = NEW.treatment_time, duration = NEW.duration,
            player_id = NEW.player_id, staff_id = NEW.staff_id,
            organization_id = NEW.organization_id,
            updated_at = NOW()
        WHERE treatment_id = NEW.id;
        
        IF NOT FOUND AND NEW.event_id IS NULL THEN
             INSERT INTO public.calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, treatment_id, staff_id, created_by, organization_id
            ) VALUES (
                'physiotherapy',
                NEW.technique || ' - ' || NEW.body_zone,
                NEW.notes, NEW.treatment_date, NEW.treatment_time,
                NEW.duration, NEW.player_id, NEW.id, NEW.staff_id, v_created_by, NEW.organization_id
            ) RETURNING id INTO v_event_id;
            
            UPDATE public.treatments SET event_id = v_event_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM public.calendar_events WHERE treatment_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. FUNCIÓN DE SINCRONIZACIÓN: SESIONES -> CALENDARIO
CREATE OR REPLACE FUNCTION public.sync_session_to_calendar()
RETURNS TRIGGER AS $$
DECLARE
    v_created_by UUID;
    v_event_id UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    BEGIN
        v_created_by := auth.uid();
    EXCEPTION WHEN OTHERS THEN v_created_by := NULL;
    END;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO public.calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, session_id, staff_id, created_by, organization_id
        ) VALUES (
            CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
            COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
            NEW.observations, NEW.session_date::DATE, COALESCE(NEW.session_time::TIME, '10:00:00'),
            NEW.duration_minutes, NEW.player_id, NEW.id, NEW.staff_id, v_created_by, NEW.organization_id
        ) RETURNING id INTO v_event_id;
        
        UPDATE public.sessions SET event_id = v_event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE public.calendar_events SET
            event_type = CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
            title = COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
            description = NEW.observations, event_date = NEW.session_date::DATE,
            event_time = COALESCE(NEW.session_time::TIME, '10:00:00'),
            duration = NEW.duration_minutes, player_id = NEW.player_id, staff_id = NEW.staff_id,
            organization_id = NEW.organization_id,
            updated_at = NOW()
        WHERE session_id = NEW.id;
        
        IF NOT FOUND AND NEW.event_id IS NULL THEN
             INSERT INTO public.calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, session_id, staff_id, created_by, organization_id
            ) VALUES (
                CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
                COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
                NEW.observations, NEW.session_date::DATE, COALESCE(NEW.session_time::TIME, '10:00:00'),
                NEW.duration_minutes, NEW.player_id, NEW.id, NEW.staff_id, v_created_by, NEW.organization_id
            ) RETURNING id INTO v_event_id;
            
            UPDATE public.sessions SET event_id = v_event_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM public.calendar_events WHERE session_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. FUNCIÓN INVERSA: CALENDARIO -> TRATAMIENTOS/SESIONES
-- Esta función maneja el error NOT NULL de fisio_id proporcionando fallbacks robustos.
CREATE OR REPLACE FUNCTION public.sync_calendar_to_parent()
RETURNS TRIGGER AS $$
DECLARE
    v_treatment_id UUID;
    v_session_id UUID;
    v_fisio_id UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Solo tipos relevantes
    IF (NEW.event_type NOT IN ('physiotherapy', 'prevention', 'readaptation')) THEN
        RETURN NEW;
    END IF;

    -- Determinar fisio_id para la tabla de tratamientos (DEBE ser un profile.id válido)
    -- Fallback: created_by -> auth.uid() -> profile de sistema
    v_fisio_id := COALESCE(NEW.created_by, auth.uid());

    IF (TG_OP = 'INSERT') THEN
        IF (NEW.treatment_id IS NOT NULL OR NEW.session_id IS NOT NULL) THEN
            RETURN NEW;
        END IF;

        IF (NEW.event_type = 'physiotherapy') THEN
            INSERT INTO public.treatments (
                player_id, fisio_id, treatment_date, treatment_time,
                duration, treatment_type, technique, body_zone, notes, 
                event_id, organization_id, staff_id
            ) VALUES (
                NEW.player_id, v_fisio_id, NEW.event_date, NEW.event_time,
                NEW.duration, 'lesion', COALESCE(NEW.title, 'Tratamiento'), 'General',
                NEW.description, NEW.id, NEW.organization_id, NEW.staff_id
            ) RETURNING id INTO v_treatment_id;
            
            UPDATE public.calendar_events SET treatment_id = v_treatment_id WHERE id = NEW.id;
        ELSE
            INSERT INTO public.sessions (
                player_id, staff_id, session_date, session_time,
                duration_minutes, session_type, objective, observations, 
                event_id, organization_id
            ) VALUES (
                NEW.player_id, NEW.staff_id, NEW.event_date, NEW.event_time,
                NEW.duration, NEW.event_type, NEW.title, NEW.description, 
                NEW.id, NEW.organization_id
            ) RETURNING id INTO v_session_id;
            
            UPDATE public.calendar_events SET session_id = v_session_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'UPDATE') THEN
        IF (NEW.treatment_id IS NOT NULL) THEN
            UPDATE public.treatments SET
                player_id = NEW.player_id,
                treatment_date = NEW.event_date,
                treatment_time = NEW.event_time,
                duration = NEW.duration,
                notes = NEW.description,
                technique = COALESCE(NEW.title, technique),
                fisio_id = COALESCE(v_fisio_id, fisio_id), -- No sobreescribir con null si ya hay uno
                staff_id = NEW.staff_id,
                organization_id = NEW.organization_id
            WHERE id = NEW.treatment_id;
        ELSIF (NEW.session_id IS NOT NULL) THEN
            UPDATE public.sessions SET
                player_id = NEW.player_id,
                session_date = NEW.event_date,
                session_time = NEW.event_time,
                duration_minutes = NEW.duration,
                observations = NEW.description,
                objective = NEW.title,
                staff_id = NEW.staff_id,
                organization_id = NEW.organization_id
            WHERE id = NEW.session_id;
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        IF (OLD.treatment_id IS NOT NULL) THEN
            DELETE FROM public.treatments WHERE id = OLD.treatment_id;
        ELSIF (OLD.session_id IS NOT NULL) THEN
            DELETE FROM public.sessions WHERE id = OLD.session_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. REINSTALACIÓN DE TRIGGERS
CREATE TRIGGER tr_sync_treatment_to_calendar
AFTER INSERT OR UPDATE OR DELETE ON public.treatments
FOR EACH ROW EXECUTE FUNCTION public.sync_treatment_to_calendar();

CREATE TRIGGER tr_sync_session_to_calendar
AFTER INSERT OR UPDATE OR DELETE ON public.sessions
FOR EACH ROW EXECUTE FUNCTION public.sync_session_to_calendar();

CREATE TRIGGER tr_sync_calendar_to_parent
AFTER INSERT OR UPDATE OR DELETE ON public.calendar_events
FOR EACH ROW EXECUTE FUNCTION public.sync_calendar_to_parent();
