-- ====================================================================
-- FINAL CALENDAR SYNC REPAIR & CONSOLIDATION
-- ====================================================================
-- Objetivo: Eliminar conflictos de duplicidad y asegurar sincronía robusta.

-- 1. LIMPIEZA TOTAL DE DISPARADORES Y FUNCIONES ANTIGUAS
DROP TRIGGER IF EXISTS tr_sync_treatment_to_calendar ON public.treatments;
DROP TRIGGER IF EXISTS tr_sync_session_to_calendar ON public.sessions;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_treatment ON public.calendar_events;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_session ON public.calendar_events;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_parent ON public.calendar_events;

DROP FUNCTION IF EXISTS public.sync_treatment_to_calendar() CASCADE;
DROP FUNCTION IF EXISTS public.sync_session_to_calendar() CASCADE;
DROP FUNCTION IF EXISTS public.sync_calendar_to_treatment() CASCADE;
DROP FUNCTION IF EXISTS public.sync_calendar_to_session() CASCADE;

-- 2. ASEGURAR RESTRICCIONES DE UNICIDAD
-- Limpiar duplicados previos si existen (solo por si acaso)
DELETE FROM public.calendar_events
WHERE id IN (
    SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER (PARTITION BY treatment_id ORDER BY created_at DESC) as rn
        FROM public.calendar_events
        WHERE treatment_id IS NOT NULL
    ) t WHERE t.rn > 1
);

DELETE FROM public.calendar_events
WHERE id IN (
    SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY created_at DESC) as rn
        FROM public.calendar_events
        WHERE session_id IS NOT NULL
    ) t WHERE t.rn > 1
);

DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'calendar_events_treatment_id_unique') THEN
        ALTER TABLE public.calendar_events ADD CONSTRAINT calendar_events_treatment_id_unique UNIQUE (treatment_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'calendar_events_session_id_unique') THEN
        ALTER TABLE public.calendar_events ADD CONSTRAINT calendar_events_session_id_unique UNIQUE (session_id);
    END IF;
END $$;

-- 3. FUNCIÓN DE SINCRONIZACIÓN: TRATAMIENTOS -> CALENDARIO
CREATE OR REPLACE FUNCTION public.sync_treatment_to_calendar()
RETURNS TRIGGER AS $$
DECLARE
    v_created_by UUID;
    v_event_id UUID;
BEGIN
    -- Evitar bucles infinitos (profundidad > 1)
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Obtener usuario actual de forma segura
    BEGIN
        v_created_by := auth.uid();
    EXCEPTION WHEN OTHERS THEN v_created_by := NULL;
    END;

    IF (TG_OP = 'INSERT') THEN
        -- Solo insertar si no existe ya un evento vinculado
        IF NOT EXISTS (SELECT 1 FROM public.calendar_events WHERE treatment_id = NEW.id) THEN
            INSERT INTO public.calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, treatment_id, staff_id, created_by
            ) VALUES (
                'physiotherapy',
                NEW.technique || ' - ' || NEW.body_zone,
                NEW.notes, NEW.treatment_date, NEW.treatment_time,
                NEW.duration, NEW.player_id, NEW.id, NEW.fisio_id, v_created_by
            ) RETURNING id INTO v_event_id;
            
            -- Actualizar el enlace en el tratamiento
            UPDATE public.treatments SET event_id = v_event_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'UPDATE') THEN
        -- Actualizar el evento existente
        UPDATE public.calendar_events SET
            event_type = 'physiotherapy',
            title = NEW.technique || ' - ' || NEW.body_zone,
            description = NEW.notes, event_date = NEW.treatment_date,
            event_time = NEW.treatment_time, duration = NEW.duration,
            player_id = NEW.player_id, staff_id = NEW.fisio_id,
            updated_at = NOW()
        WHERE treatment_id = NEW.id;
        
        -- Si no se encontró y no tiene event_id, crear uno nuevo
        IF NOT FOUND AND NEW.event_id IS NULL THEN
             INSERT INTO public.calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, treatment_id, staff_id, created_by
            ) VALUES (
                'physiotherapy',
                NEW.technique || ' - ' || NEW.body_zone,
                NEW.notes, NEW.treatment_date, NEW.treatment_time,
                NEW.duration, NEW.player_id, NEW.id, NEW.fisio_id, v_created_by
            ) RETURNING id INTO v_event_id;
            
            UPDATE public.treatments SET event_id = v_event_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM public.calendar_events WHERE treatment_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. FUNCIÓN DE SINCRONIZACIÓN: SESIONES -> CALENDARIO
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
        IF NOT EXISTS (SELECT 1 FROM public.calendar_events WHERE session_id = NEW.id) THEN
            INSERT INTO public.calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, session_id, staff_id, created_by
            ) VALUES (
                CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
                COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
                NEW.observations, NEW.session_date::DATE, COALESCE(NEW.session_time::TIME, '10:00:00'),
                NEW.duration_minutes, NEW.player_id, NEW.id, NEW.staff_id, v_created_by
            ) RETURNING id INTO v_event_id;
            
            UPDATE public.sessions SET event_id = v_event_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE public.calendar_events SET
            event_type = CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
            title = COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
            description = NEW.observations, event_date = NEW.session_date::DATE,
            event_time = COALESCE(NEW.session_time::TIME, '10:00:00'),
            duration = NEW.duration_minutes, player_id = NEW.player_id, staff_id = NEW.staff_id,
            updated_at = NOW()
        WHERE session_id = NEW.id;
        
        IF NOT FOUND AND NEW.event_id IS NULL THEN
             INSERT INTO public.calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, session_id, staff_id, created_by
            ) VALUES (
                CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
                COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
                NEW.observations, NEW.session_date::DATE, COALESCE(NEW.session_time::TIME, '10:00:00'),
                NEW.duration_minutes, NEW.player_id, NEW.id, NEW.staff_id, v_created_by
            ) RETURNING id INTO v_event_id;
            
            UPDATE public.sessions SET event_id = v_event_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM public.calendar_events WHERE session_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. FUNCIÓN INVERSA: CALENDARIO -> TRATAMIENTOS/SESIONES
CREATE OR REPLACE FUNCTION public.sync_calendar_to_parent()
RETURNS TRIGGER AS $$
DECLARE
    v_treatment_id UUID;
    v_session_id UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Solo nos interesan los tipos clínicos/entrenamiento
    IF (NEW.event_type NOT IN ('physiotherapy', 'prevention', 'readaptation')) THEN
        RETURN NEW;
    END IF;

    IF (TG_OP = 'INSERT') THEN
        -- Si viene de un tratamiento/sesión, ya tendrá el ID y no hay que hacer nada
        IF (NEW.treatment_id IS NOT NULL OR NEW.session_id IS NOT NULL) THEN
            RETURN NEW;
        END IF;

        -- Crear tratamiento o sesión según el tipo
        IF (NEW.event_type = 'physiotherapy') THEN
            INSERT INTO public.treatments (
                player_id, fisio_id, treatment_date, treatment_time,
                duration, treatment_type, technique, body_zone, notes, event_id
            ) VALUES (
                NEW.player_id, NEW.staff_id, NEW.event_date, NEW.event_time,
                NEW.duration, 'lesion', COALESCE(NEW.title, 'Tratamiento'), 'General',
                NEW.description, NEW.id
            ) RETURNING id INTO v_treatment_id;
            
            -- Link back
            UPDATE public.calendar_events SET treatment_id = v_treatment_id WHERE id = NEW.id;
        ELSE
            -- Prevención o Readaptación -> Session
            INSERT INTO public.sessions (
                player_id, staff_id, session_date, session_time,
                duration_minutes, session_type, objective, observations, event_id
            ) VALUES (
                NEW.player_id, NEW.staff_id, NEW.event_date, NEW.event_time,
                NEW.duration, NEW.event_type, NEW.title, NEW.description, NEW.id
            ) RETURNING id INTO v_session_id;
            
            -- Link back
            UPDATE public.calendar_events SET session_id = v_session_id WHERE id = NEW.id;
        END IF;

    ELSIF (TG_OP = 'UPDATE') THEN
        -- Sincronizar cambios hacia el padre
        IF (NEW.treatment_id IS NOT NULL) THEN
            UPDATE public.treatments SET
                player_id = NEW.player_id,
                treatment_date = NEW.event_date,
                treatment_time = NEW.event_time,
                duration = NEW.duration,
                notes = NEW.description,
                technique = COALESCE(NEW.title, technique),
                fisio_id = NEW.staff_id
            WHERE id = NEW.treatment_id;
        ELSIF (NEW.session_id IS NOT NULL) THEN
            UPDATE public.sessions SET
                player_id = NEW.player_id,
                session_date = NEW.event_date,
                session_time = NEW.event_time,
                duration_minutes = NEW.duration,
                observations = NEW.description,
                objective = NEW.title,
                staff_id = NEW.staff_id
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

-- 6. REINSTALAR DISPARADORES
CREATE TRIGGER tr_sync_treatment_to_calendar
AFTER INSERT OR UPDATE OR DELETE ON public.treatments
FOR EACH ROW EXECUTE FUNCTION public.sync_treatment_to_calendar();

CREATE TRIGGER tr_sync_session_to_calendar
AFTER INSERT OR UPDATE OR DELETE ON public.sessions
FOR EACH ROW EXECUTE FUNCTION public.sync_session_to_calendar();

CREATE TRIGGER tr_sync_calendar_to_parent
AFTER INSERT OR UPDATE OR DELETE ON public.calendar_events
FOR EACH ROW EXECUTE FUNCTION public.sync_calendar_to_parent();
