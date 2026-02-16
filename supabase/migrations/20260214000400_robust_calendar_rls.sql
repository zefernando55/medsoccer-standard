-- ====================================================================
-- ROBUST CALENDAR RLS & SYNC FIX (v5)
-- ====================================================================
-- Fixes the RLS error when creating treatments/sessions
-- by ensuring triggers use SECURITY DEFINER and policies are inclusive.

-- 1. Ensure public.user_organization_id() is robust
CREATE OR REPLACE FUNCTION public.user_organization_id()
RETURNS UUID AS $$
    SELECT current_organization_id 
    FROM public.profiles 
    WHERE id = auth.uid()
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- 2. Update Calendar Events RLS Policies
-- We need to allow insertion if the user is a member of the organization,
-- even if their current_organization_id is not set.
DROP POLICY IF EXISTS "Users can insert their organization calendar events" ON public.calendar_events;
CREATE POLICY "Users can insert their organization calendar events" ON public.calendar_events
FOR INSERT TO authenticated
WITH CHECK (
    organization_id = public.user_organization_id() 
    OR 
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND organization_id = public.calendar_events.organization_id
    )
);

DROP POLICY IF EXISTS "Users can view their organization calendar events" ON public.calendar_events;
CREATE POLICY "Users can view their organization calendar events" ON public.calendar_events
FOR SELECT TO authenticated
USING (
    organization_id = public.user_organization_id() 
    OR 
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND organization_id = public.calendar_events.organization_id
    )
);

DROP POLICY IF EXISTS "Users can update their organization calendar events" ON public.calendar_events;
CREATE POLICY "Users can update their organization calendar events" ON public.calendar_events
FOR UPDATE TO authenticated
USING (
    organization_id = public.user_organization_id() 
    OR 
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND organization_id = public.calendar_events.organization_id
    )
);

DROP POLICY IF EXISTS "Users can delete their organization calendar events" ON public.calendar_events;
CREATE POLICY "Users can delete their organization calendar events" ON public.calendar_events
FOR DELETE TO authenticated
USING (
    organization_id = public.user_organization_id() 
    OR 
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND organization_id = public.calendar_events.organization_id
    )
);

-- 3. Robust Sync Function: PARENTS -> CALENDAR (SECURITY DEFINER is CRITICAL)
CREATE OR REPLACE FUNCTION public.fn_sync_parent_to_calendar_v5()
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
    v_org_id UUID;
BEGIN
    -- Prevent infinite loops
    IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

    -- Basic data from NEW record
    v_org_id := NEW.organization_id;
    
    -- Fallback for org_id if null (shouldn't happen but for safety)
    IF v_org_id IS NULL THEN
        v_org_id := public.user_organization_id();
    END IF;

    -- Table specific mapping
    IF (TG_TABLE_NAME = 'treatments') THEN
        v_type := 'physiotherapy';
        v_title := COALESCE(NEW.technique, 'Tratamiento') || ' - ' || COALESCE(NEW.body_zone, 'General');
        v_desc := NEW.notes;
        v_date := NEW.treatment_date;
        v_time := NEW.treatment_time;
        v_dur := NEW.duration;
        -- En treatments staff_id es el link opcional a la tabla staff
        v_staff := NEW.staff_id; 
        v_created_by := NEW.fisio_id; -- El perfil que lo creó
    ELSIF (TG_TABLE_NAME = 'sessions') THEN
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
            v_staff, v_created_by, v_org_id, FALSE
        ) RETURNING id INTO v_event_id;
        
        -- Guardar el link en el padre
        IF (TG_TABLE_NAME = 'treatments') THEN
            UPDATE public.treatments SET event_id = v_event_id WHERE id = NEW.id;
        ELSIF (TG_TABLE_NAME = 'sessions') THEN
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
            organization_id = v_org_id,
            updated_at = NOW()
        WHERE (treatment_id = NEW.id) OR (session_id = NEW.id);
        
        -- Si no existe el evento, lo creamos (evita inconsistencia)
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
                v_staff, v_created_by, v_org_id, FALSE
            ) RETURNING id INTO v_event_id;
            
            IF (TG_TABLE_NAME = 'treatments') THEN
                UPDATE public.treatments SET event_id = v_event_id WHERE id = NEW.id;
            ELSIF (TG_TABLE_NAME = 'sessions') THEN
                UPDATE public.sessions SET event_id = v_event_id WHERE id = NEW.id;
            END IF;
        END IF;

    ELSIF (TG_OP = 'DELETE') THEN
        DELETE FROM public.calendar_events WHERE (treatment_id = OLD.id) OR (session_id = OLD.id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Robust Sync Function: CALENDAR -> PARENTS
CREATE OR REPLACE FUNCTION public.fn_sync_calendar_to_parent_v5()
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

    -- Fallback para fisio_id (NOT NULL en treatments)
    v_fisio_id := COALESCE(NEW.created_by, auth.uid());
    
    IF v_fisio_id IS NULL THEN
        SELECT id INTO v_fisio_id FROM public.profiles 
        WHERE current_organization_id = NEW.organization_id 
        AND role IN ('admin', 'owner', 'fisio') 
        LIMIT 1;
    END IF;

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

-- 5. RE-INSTALAR TODOS LOS TRIGGERS POSIBLES (Limpieza previa)
DROP TRIGGER IF EXISTS tr_sync_treatment_to_calendar ON public.treatments;
DROP TRIGGER IF EXISTS tr_sync_treatment_to_calendar_final ON public.treatments;
DROP TRIGGER IF EXISTS tr_sync_treatment_to_calendar_v5 ON public.treatments;
CREATE TRIGGER tr_sync_treatment_to_calendar_v5
AFTER INSERT OR UPDATE OR DELETE ON public.treatments
FOR EACH ROW EXECUTE FUNCTION public.fn_sync_parent_to_calendar_v5();

DROP TRIGGER IF EXISTS tr_sync_session_to_calendar ON public.sessions;
DROP TRIGGER IF EXISTS tr_sync_session_to_calendar_final ON public.sessions;
DROP TRIGGER IF EXISTS tr_sync_session_to_calendar_v5 ON public.sessions;
CREATE TRIGGER tr_sync_session_to_calendar_v5
AFTER INSERT OR UPDATE OR DELETE ON public.sessions
FOR EACH ROW EXECUTE FUNCTION public.fn_sync_parent_to_calendar_v5();

DROP TRIGGER IF EXISTS tr_sync_calendar_to_parent ON public.calendar_events;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_parent_final ON public.calendar_events;
DROP TRIGGER IF EXISTS tr_sync_calendar_to_parent_v5 ON public.calendar_events;
CREATE TRIGGER tr_sync_calendar_to_parent_v5
AFTER INSERT OR UPDATE OR DELETE ON public.calendar_events
FOR EACH ROW EXECUTE FUNCTION public.fn_sync_calendar_to_parent_v5();

-- 6. Verificación final
COMMENT ON FUNCTION public.fn_sync_parent_to_calendar_v5() IS 'Syncs treatments and sessions to calendar bypassing RLS';
COMMENT ON FUNCTION public.fn_sync_calendar_to_parent_v5() IS 'Syncs calendar to treatments/sessions bypassing RLS';

NOTIFY pgrst, 'reload schema';
