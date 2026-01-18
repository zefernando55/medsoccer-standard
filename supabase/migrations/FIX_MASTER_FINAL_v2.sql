-- PASO 1: Asegurar que las columnas existen en calendar_events
-- Ejecuta este bloque primero para que la tabla tenga los campos necesarios
ALTER TABLE public.calendar_events ADD COLUMN IF NOT EXISTS staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL;
ALTER TABLE public.calendar_events ADD COLUMN IF NOT EXISTS session_id UUID;
ALTER TABLE public.calendar_events ADD COLUMN IF NOT EXISTS treatment_id UUID;

-- PASO 2: Liberar la restricción de created_by para evitar errores fatales
ALTER TABLE public.calendar_events DROP CONSTRAINT IF EXISTS calendar_events_created_by_fkey;
ALTER TABLE public.calendar_events ADD CONSTRAINT calendar_events_created_by_fkey 
FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- PASO 3: Actualizar el sincronizador de SESIONES (Prevención/Readaptación)
CREATE OR REPLACE FUNCTION public.sync_session_to_calendar()
RETURNS TRIGGER AS $$
DECLARE
    v_created_by UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Obtener el ID del perfil de forma segura
    BEGIN
        SELECT id INTO v_created_by FROM public.profiles WHERE id = auth.uid();
    EXCEPTION WHEN OTHERS THEN
        v_created_by := NULL;
    END;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO public.calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, session_id, staff_id, created_by
        ) VALUES (
            CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
            COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
            NEW.observations, NEW.session_date::DATE, COALESCE(NEW.session_time::TIME, '10:00:00'),
            NEW.duration_minutes, NEW.player_id, NEW.id, NEW.staff_id, v_created_by
        ) RETURNING id INTO NEW.event_id;
        
        UPDATE public.sessions SET event_id = NEW.event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE public.calendar_events SET
            event_type = CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
            title = COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
            description = NEW.observations, event_date = NEW.session_date::DATE,
            event_time = COALESCE(NEW.session_time::TIME, '10:00:00'),
            duration = NEW.duration_minutes, player_id = NEW.player_id, staff_id = NEW.staff_id
        WHERE session_id = NEW.id;
        
    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM public.calendar_events WHERE session_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- PASO 4: Actualizar el sincronizador de TRATAMIENTOS (Fisioterapia en ROJO)
CREATE OR REPLACE FUNCTION public.sync_treatment_to_calendar()
RETURNS TRIGGER AS $$
DECLARE
    v_created_by UUID;
BEGIN
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Obtener el ID del perfil de forma segura
    BEGIN
        SELECT id INTO v_created_by FROM public.profiles WHERE id = auth.uid();
    EXCEPTION WHEN OTHERS THEN
        v_created_by := NULL;
    END;

    IF (TG_OP = 'INSERT') THEN
        INSERT INTO public.calendar_events (
            event_type, title, description, event_date, event_time, 
            duration, player_id, treatment_id, staff_id, created_by
        ) VALUES (
            'physiotherapy', -- Asegura el color ROJO
            NEW.technique || ' - ' || NEW.body_zone,
            NEW.notes, NEW.treatment_date, NEW.treatment_time,
            NEW.duration, NEW.player_id, NEW.id, NEW.fisio_id, v_created_by
        ) RETURNING id INTO NEW.event_id;
        
        UPDATE public.treatments SET event_id = NEW.event_id WHERE id = NEW.id;

    ELSIF (TG_OP = 'UPDATE') THEN
        UPDATE public.calendar_events SET
            event_type = 'physiotherapy',
            title = NEW.technique || ' - ' || NEW.body_zone,
            description = NEW.notes, event_date = NEW.treatment_date,
            event_time = NEW.treatment_time, duration = NEW.duration,
            player_id = NEW.player_id, staff_id = NEW.fisio_id
        WHERE treatment_id = NEW.id;
        
    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM public.calendar_events WHERE treatment_id = OLD.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- PASO 5: Forzar sincronización de registros huérfanos
UPDATE public.treatments SET updated_at = NOW() WHERE event_id IS NULL;
UPDATE public.sessions SET updated_at = NOW() WHERE event_id IS NULL;
