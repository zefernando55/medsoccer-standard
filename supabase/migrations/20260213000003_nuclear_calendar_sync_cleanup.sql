-- ====================================================================
-- NUCLEAR CALENDAR SYNC REPAIR (v4)
-- ====================================================================
-- Objetivo: Eliminar CUALQUIER rastro de funciones antiguas (incluyendo la fantasma 'sync_medical_calendar')
-- y establecer un sistema de sincronización robusto con fallbacks para evitar errores NOT NULL.

-- 1. LIMPIEZA TOTAL DE FUNCIONES (Incluso las que no aparecen en archivos locales)
DROP FUNCTION IF EXISTS public.sync_medical_calendar() CASCADE;
DROP FUNCTION IF EXISTS public.sync_treatment_to_calendar() CASCADE;
DROP FUNCTION IF EXISTS public.sync_treatments_to_calendar() CASCADE;
DROP FUNCTION IF EXISTS public.sync_calendar_to_treatment() CASCADE;
DROP FUNCTION IF EXISTS public.sync_calendar_to_parent() CASCADE;
DROP FUNCTION IF EXISTS public.sync_treatment_to_calendar_v2() CASCADE;
DROP FUNCTION IF EXISTS public.sync_session_to_calendar() CASCADE;
DROP FUNCTION IF EXISTS public.sync_calendar_to_session() CASCADE;

-- 2. LIMPIEZA TOTAL DE TRIGGERS
DROP TRIGGER IF EXISTS tr_sync_medical_calendar ON public.calendar_events;
DROP TRIGGER IF EXISTS tr_sync_treatment_to_calendar ON public.treatments;
DROP TRIGGER IF EXISTS tr_sync_treatments_to_calendar ON public.treatments;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_treatment ON public.calendar_events;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_parent ON public.calendar_events;
DROP TRIGGER IF EXISTS tr_sync_treatment_to_calendar_final ON public.treatments;
DROP TRIGGER IF EXISTS tr_sync_session_to_calendar ON public.sessions;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_session ON public.calendar_events;

-- 3. FUNCIÓN DE SINCRONIZACIÓN: PADRES -> CALENDARIO
CREATE OR REPLACE FUNCTION public.fn_sync_parent_to_calendar()
RETURNS TRIGGER AS $$
DECLARE
    v_created_by UUID;
    v_event_id UUID;
    v_type TEXT;
    v_title TEXT;
    v_desc TEXT;
    v_date DATE;
    v_time TIME;
    v_dur INTEGER;
    v_staff UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Datos específicos según la tabla
    IF (TG_TABLE_NAME = 'treatments') THEN
        v_type := 'physiotherapy';
        v_title := NEW.technique || ' - ' || NEW.body_zone;
        v_desc := NEW.notes;
        v_date := NEW.treatment_date;
        v_time := NEW.treatment_time;
        v_dur := NEW.duration;
        v_staff := NEW.staff_id; -- Usamos staff_id (referencia a tabla staff)
        v_created_by := NEW.fisio_id; -- El perfil que lo creó
    ELSE
        v_type := CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END;
        v_title := COALESCE(NEW.objective, 'Sesión');
        v_desc := NEW.observations;
        v_date := NEW.session_date::DATE;
        v_time := COALESCE(NEW.session_time::TIME, '10:00:00');
        v_dur := NEW.duration_minutes;
        v_staff := NEW.staff_id;
        v_created_by := auth.uid();
    END IF;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO public.calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, treatment_id, session_id, staff_id, 
            created_by, organization_id, is_team_event
        ) VALUES (
            v_type, v_title, v_desc, v_date, v_time,
            v_dur, NEW.player_id, 
            CASE WHEN TG_TABLE_NAME = 'treatments' THEN NEW.id ELSE NULL END,
            CASE WHEN TG_TABLE_NAME = 'sessions' THEN NEW.id ELSE NULL END,
            v_staff, v_created_by, NEW.organization_id, FALSE
        ) RETURNING id INTO v_event_id;
        
        -- Guardar el link
        IF (TG_TABLE_NAME = 'treatments') THEN
            UPDATE public.treatments SET event_id = v_event_id WHERE id = NEW.id;
        ELSE
            UPDATE public.sessions SET event_id = v_event_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE public.calendar_events SET
            event_type = v_type,
            title = v_title,
            description = v_desc,
            event_date = v_date,
            event_time = v_time,
            duration = v_dur,
            player_id = NEW.player_id,
            staff_id = v_staff,
            organization_id = NEW.organization_id,
            updated_at = NOW()
        WHERE (treatment_id = NEW.id) OR (session_id = NEW.id);
        
        -- Si no existe el evento, lo creamos (reparación automática)
        IF NOT FOUND AND NEW.event_id IS NULL THEN
            INSERT INTO public.calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, treatment_id, session_id, staff_id, 
                created_by, organization_id, is_team_event
            ) VALUES (
                v_type, v_title, v_desc, v_date, v_time,
                v_dur, NEW.player_id, 
                CASE WHEN TG_TABLE_NAME = 'treatments' THEN NEW.id ELSE NULL END,
                CASE WHEN TG_TABLE_NAME = 'sessions' THEN NEW.id ELSE NULL END,
                v_staff, v_created_by, NEW.organization_id, FALSE
            ) RETURNING id INTO v_event_id;
            
            IF (TG_TABLE_NAME = 'treatments') THEN
                UPDATE public.treatments SET event_id = v_event_id WHERE id = NEW.id;
            ELSE
                UPDATE public.sessions SET event_id = v_event_id WHERE id = NEW.id;
            END IF;
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM public.calendar_events WHERE (treatment_id = OLD.id) OR (session_id = OLD.id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. FUNCIÓN DE SINCRONIZACIÓN: CALENDARIO -> PADRES
CREATE OR REPLACE FUNCTION public.fn_sync_calendar_to_parent()
RETURNS TRIGGER AS $$
DECLARE
    v_parent_id UUID;
    v_fisio_id UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Solo tipos relevantes
    IF (NEW.event_type NOT IN ('physiotherapy', 'prevention', 'readaptation')) THEN
        RETURN NEW;
    END IF;

    -- FALLBACK CRÍTICO: fisio_id no puede ser NULL en treatments
    -- 1. Intentamos NEW.created_by
    -- 2. Si es null, intentamos auth.uid()
    -- 3. Si sigue siendo null (ej. cron o rpc raro), buscamos el primer admin de la organización
    v_fisio_id := COALESCE(NEW.created_by, auth.uid());
    
    IF v_fisio_id IS NULL THEN
        SELECT id INTO v_fisio_id FROM public.profiles 
        WHERE current_organization_id = NEW.organization_id 
        AND role IN ('admin', 'owner', 'fisio') 
        LIMIT 1;
    END IF;

    -- Si v_fisio_id sigue siendo NULL por alguna razón extrema, usamos un UUID de sistema o fallamos con gracia
    IF v_fisio_id IS NULL THEN
        -- Intentar obtener cualquier perfil válido para no romper la transacción
        SELECT id INTO v_fisio_id FROM public.profiles LIMIT 1;
    END IF;

    IF (TG_OP = 'INSERT') THEN
        -- Si ya tiene IDs vinculados, no hacemos nada (evita duplicidad)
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
            ) RETURNING id INTO v_parent_id;
            
            UPDATE public.calendar_events SET treatment_id = v_parent_id WHERE id = NEW.id;
        ELSE
            -- Prevención o Readaptación
            INSERT INTO public.sessions (
                player_id, staff_id, session_date, session_time,
                duration_minutes, session_type, objective, observations, 
                event_id, organization_id
            ) VALUES (
                NEW.player_id, NEW.staff_id, NEW.event_date, NEW.event_time,
                NEW.duration, CASE WHEN NEW.event_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
                NEW.title, NEW.description, NEW.id, NEW.organization_id
            ) RETURNING id INTO v_parent_id;
            
            UPDATE public.calendar_events SET session_id = v_parent_id WHERE id = NEW.id;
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
                fisio_id = COALESCE(v_fisio_id, fisio_id),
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

-- 5. REINSTALACIÓN DE TRIGGERS CON NOMBRES ÚNICOS
CREATE TRIGGER tr_sync_treatment_to_calendar_final
AFTER INSERT OR UPDATE OR DELETE ON public.treatments
FOR EACH ROW EXECUTE FUNCTION public.fn_sync_parent_to_calendar();

CREATE TRIGGER tr_sync_session_to_calendar_final
AFTER INSERT OR UPDATE OR DELETE ON public.sessions
FOR EACH ROW EXECUTE FUNCTION public.fn_sync_parent_to_calendar();

CREATE TRIGGER tr_sync_calendar_to_parent_final
AFTER INSERT OR UPDATE OR DELETE ON public.calendar_events
FOR EACH ROW EXECUTE FUNCTION public.fn_sync_calendar_to_parent();
