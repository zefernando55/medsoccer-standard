-- =====================================================
-- AUTOMATIC PUSH NOTIFICATIONS TRIGGER
-- =====================================================

-- 1. Enable pg_net extension (required for making HTTP calls from SQL)
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Create the function that will be called by the trigger
CREATE OR REPLACE FUNCTION notify_push_on_new_notification()
RETURNS TRIGGER AS $$
DECLARE
    v_token TEXT;
    v_message JSONB;
    v_enabled BOOLEAN;
    v_start_time TIME;
    v_end_time TIME;
    v_now TIME := CURRENT_TIME;
BEGIN
    -- 1. Find the recipient's settings
    SELECT expo_push_token, push_notifications_enabled, notifications_start_time, notifications_end_time
    INTO v_token, v_enabled, v_start_time, v_end_time
    FROM profiles
    WHERE id = NEW.recipient_id;

    -- 2. Check if notifications are allowed
    IF v_token IS NOT NULL AND v_token <> '' AND v_enabled = true THEN
        -- Check schedule
        IF v_now >= v_start_time AND v_now <= v_end_time THEN
            -- Construct the message for Expo API
            v_message := jsonb_build_object(
                'to', v_token,
                'title', NEW.title,
                'body', COALESCE(NEW.message, ''),
                'sound', 'default',
                'data', jsonb_build_object(
                    'id', NEW.id,
                    'action_type', NEW.action_type,
                    'action_id', NEW.action_id
                )
            );

            -- Send via pg_net (HTTP POST)
            PERFORM net.http_post(
                url := 'https://exp.host/--/api/v2/push/send',
                headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
                body := v_message
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Create the trigger on notifications table
DROP TRIGGER IF EXISTS tr_notify_push_on_notification ON notifications;
CREATE TRIGGER tr_notify_push_on_notification
AFTER INSERT ON notifications
FOR EACH ROW
EXECUTE FUNCTION notify_push_on_new_notification();
