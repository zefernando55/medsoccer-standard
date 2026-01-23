-- =====================================================
-- TRIGGER: NOTIFICAR CAMBIO DE HORARIO EN EVENTOS
-- =====================================================

-- 1. Función Trigger para notificar cambios de horario
-- 1. Función Trigger para notificar cambios de horario y nuevos eventos
CREATE OR REPLACE FUNCTION notify_schedule_change()
RETURNS TRIGGER AS $$
DECLARE
    v_recipient_id UUID;
    v_sender_id UUID;
    v_title TEXT;
    v_message TEXT;
    v_old_time TEXT;
    v_new_time TEXT;
BEGIN
    -- Caso 1: UPDATE (Cambio de horario)
    IF (TG_OP = 'UPDATE') THEN
        -- Solo nos interesa si cambia la fecha o la hora
        IF (OLD.event_date IS NOT DISTINCT FROM NEW.event_date) AND (OLD.event_time IS NOT DISTINCT FROM NEW.event_time) THEN
            RETURN NEW;
        END IF;

        -- Determinar destinatario (el jugador)
        IF NEW.player_id IS NOT NULL THEN
            SELECT user_id INTO v_recipient_id FROM players WHERE id = NEW.player_id;
        ELSE
            RETURN NEW;
        END IF;

        IF v_recipient_id IS NULL THEN RETURN NEW; END IF;

        -- Formatear horas
        v_old_time := TO_CHAR(OLD.event_date, 'DD/MM') || ' ' || COALESCE(TO_CHAR(OLD.event_time, 'HH24:MI'), 'Sin hora');
        v_new_time := TO_CHAR(NEW.event_date, 'DD/MM') || ' ' || COALESCE(TO_CHAR(NEW.event_time, 'HH24:MI'), 'Sin hora');
        
        v_title := '📅 Cambio de Horario';
        v_message := 'Tu sesión de ' || NEW.title || ' se ha movido de ' || v_old_time || ' a ' || v_new_time || '.';
    
    -- Caso 2: INSERT (Nuevo evento)
    ELSIF (TG_OP = 'INSERT') THEN
         -- Determinar destinatario (el jugador)
        IF NEW.player_id IS NOT NULL THEN
            SELECT user_id INTO v_recipient_id FROM players WHERE id = NEW.player_id;
        ELSE
            RETURN NEW;
        END IF;

        IF v_recipient_id IS NULL THEN RETURN NEW; END IF;

        v_new_time := TO_CHAR(NEW.event_date, 'DD/MM') || ' ' || COALESCE(TO_CHAR(NEW.event_time, 'HH24:MI'), 'Sin hora');
        
        v_title := '🆕 Nueva Sesión Programada';
        v_message := 'Se ha programado una nueva sesión de ' || NEW.title || ' para el ' || v_new_time || '.';
    END IF;

    -- Insertar en la tabla de notificaciones
    INSERT INTO notifications (
        recipient_id,
        sender_id,
        type,
        title,
        message,
        action_type,
        action_id
    ) VALUES (
        v_recipient_id,
        NEW.created_by,
        'session_update', -- Reutilizamos el tipo o podríamos crear uno nuevo 'new_session'
        v_title,
        v_message,
        'event',
        NEW.id
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Crear Trigger
DROP TRIGGER IF EXISTS tr_notify_schedule_change ON calendar_events;
CREATE TRIGGER tr_notify_schedule_change
    AFTER INSERT OR UPDATE ON calendar_events
    FOR EACH ROW
    EXECUTE FUNCTION notify_schedule_change();
