-- =====================================================
-- 🔔 PUSH NOTIFICATIONS: RESTORE SCHEDULE RESPECT
-- =====================================================
-- This migration restores the check for users' notification schedules
-- (start/end time) which was accidentally removed in a previous fix.
-- =====================================================

-- 1. Add tracking columns to notifications if they don't exist
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS push_sent_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS scheduled_push_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS push_error TEXT;

-- 2. Improved Push Function with Schedule Check
CREATE OR REPLACE FUNCTION notify_push_on_new_notification()
RETURNS TRIGGER AS $$
DECLARE
    v_token TEXT;
    v_message JSONB;
    v_enabled BOOLEAN;
    v_start_time TIME;
    v_end_time TIME;
    v_now TIME := (CURRENT_TIME AT TIME ZONE 'UTC');
    v_today DATE := CURRENT_DATE;
BEGIN
    -- Get the token and settings directly from profiles
    SELECT expo_push_token, push_notifications_enabled, notifications_start_time, notifications_end_time
    INTO v_token, v_enabled, v_start_time, v_end_time
    FROM profiles 
    WHERE id = NEW.recipient_id;

    -- If no token in profiles, try push_tokens table (backwards compatibility)
    IF v_token IS NULL OR v_token = '' THEN
        SELECT token INTO v_token 
        FROM push_tokens 
        WHERE user_id = NEW.recipient_id AND active = true 
        ORDER BY updated_at DESC LIMIT 1;
    END IF;

    -- Send only if we have a token and notifications are enabled
    IF v_token IS NOT NULL AND v_token <> '' AND (v_enabled IS NULL OR v_enabled = true) THEN
        
        -- Default times if not set
        v_start_time := COALESCE(v_start_time, '08:00:00');
        v_end_time := COALESCE(v_end_time, '22:00:00');

        -- CHECK SCHEDULE
        IF v_now >= v_start_time AND v_now <= v_end_time THEN
            -- Construct the message for Expo
            v_message := jsonb_build_object(
                'to', v_token,
                'title', NEW.title,
                'body', COALESCE(NEW.message, ''),
                'sound', 'default',
                'data', jsonb_build_object(
                    'id', NEW.id,
                    'type', NEW.type,
                    'action_type', NEW.action_type,
                    'action_id', NEW.action_id
                )
            );

            -- Send via pg_net
            PERFORM net.http_post(
                url := 'https://exp.host/--/api/v2/push/send',
                headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
                body := v_message
            );

            -- Mark as sent
            UPDATE public.notifications SET push_sent_at = NOW() WHERE id = NEW.id;
        ELSE
            -- OUTSIDE SCHEDULE: Calculate target time
            DECLARE
                v_target_timestamp TIMESTAMP WITH TIME ZONE;
            BEGIN
                IF v_now < v_start_time THEN
                    -- Today at start_time
                    v_target_timestamp := (v_today || ' ' || v_start_time)::TIMESTAMP WITH TIME ZONE;
                ELSE
                    -- Tomorrow at start_time
                    v_target_timestamp := ((v_today + 1) || ' ' || v_start_time)::TIMESTAMP WITH TIME ZONE;
                END IF;

                RAISE NOTICE 'Skipping push for recipient %: Outside schedule. Scheduled for %', NEW.recipient_id, v_target_timestamp;
                
                -- Mark as scheduled
                UPDATE public.notifications SET scheduled_push_at = v_target_timestamp, push_error = 'scheduled' WHERE id = NEW.id;
            END;
        END IF;
    ELSE
        RAISE NOTICE 'No push token or disabled for recipient %', NEW.recipient_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Ensure Trigger is correctly set
DROP TRIGGER IF EXISTS tr_notify_push_on_notification ON notifications;
CREATE TRIGGER tr_notify_push_on_notification
AFTER INSERT ON notifications
FOR EACH ROW
EXECUTE FUNCTION notify_push_on_new_notification();

-- 4. REFRESH
NOTIFY pgrst, 'reload schema';
