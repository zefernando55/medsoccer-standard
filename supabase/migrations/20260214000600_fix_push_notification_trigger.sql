-- ====================================================================
-- PUSH NOTIFICATIONS FIX: NOTIFY SCHEDULE CHANGE (v2)
-- ====================================================================
-- Extiende el trigger de calendar_events para asegurar que
-- las notificaciones lleguen a los dispositivos móviles.

-- 1. Actualizar la función para incluir organización y organización_id
CREATE OR REPLACE FUNCTION public.notify_schedule_change()
RETURNS TRIGGER AS $$
DECLARE
    v_recipient_id UUID;
    v_recipient_profile_id UUID;
    v_title TEXT;
    v_message TEXT;
    v_old_time TEXT;
    v_new_time TEXT;
    v_org_id UUID;
BEGIN
    -- Determinar la organización (esencial para RLS de la tabla notifications)
    v_org_id := NEW.organization_id;

    -- Localizar al usuario (jugador) vinculado al evento
    IF NEW.player_id IS NOT NULL THEN
        -- Obtenemos el user_id del auth y el profile_id
        SELECT user_id INTO v_recipient_profile_id FROM public.players WHERE id = NEW.player_id;
    END IF;

    -- Si no hay destinatario claro, no podemos notificar individualmente
    IF v_recipient_profile_id IS NULL THEN RETURN NEW; END IF;

    -- Caso 1: UPDATE (Cambio de horario)
    IF (TG_OP = 'UPDATE') THEN
        -- Solo si cambia el momento del evento
        IF (OLD.event_date IS NOT DISTINCT FROM NEW.event_date) AND (OLD.event_time IS NOT DISTINCT FROM NEW.event_time) THEN
            RETURN NEW;
        END IF;

        v_old_time := TO_CHAR(OLD.event_date, 'DD/MM') || ' ' || COALESCE(TO_CHAR(OLD.event_time, 'HH24:MI'), '');
        v_new_time := TO_CHAR(NEW.event_date, 'DD/MM') || ' ' || COALESCE(TO_CHAR(NEW.event_time, 'HH24:MI'), '');
        
        v_title := '📅 Cambio de Horario';
        v_message := 'Tu sesión de ' || NEW.title || ' se ha movido de ' || v_old_time || ' a ' || v_new_time || '.';
    
    -- Caso 2: INSERT (Nueva sesión / Tratamiento)
    ELSIF (TG_OP = 'INSERT') THEN
        v_new_time := TO_CHAR(NEW.event_date, 'DD/MM') || ' ' || COALESCE(TO_CHAR(NEW.event_time, 'HH24:MI'), '');
        
        v_title := '🆕 Nueva Sesión Programada';
        v_message := 'Tienes una nueva sesión de ' || NEW.title || ' programada para el ' || v_new_time || '.';
    END IF;

    -- Insertar en la tabla de notificaciones (lo cual disparará el push via notify_push_on_new_notification)
    INSERT INTO public.notifications (
        recipient_id,
        sender_id,
        type,
        title,
        message,
        action_type,
        action_id,
        organization_id
    ) VALUES (
        v_recipient_profile_id,
        COALESCE(NEW.created_by, auth.uid()),
        'session_update',
        v_title,
        v_message,
        'event',
        NEW.id,
        v_org_id
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Asegurar que los perfiles tengan las notificaciones habilitadas por defecto
UPDATE public.profiles 
SET push_notifications_enabled = true 
WHERE push_notifications_enabled IS NULL;

-- 3. Limpiar logs antiguos de notificaciones para evitar saturación (opcional)
-- DELETE FROM notification_logs WHERE created_at < NOW() - INTERVAL '7 days';

NOTIFY pgrst, 'reload schema';
