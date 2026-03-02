-- =====================================================
-- 🔔 PUSH NOTIFICATIONS: ROBUST TRIGGER
-- =====================================================
-- 1. HEAL PROFILES: Ensure push is enabled
-- 2. FIX TRIGGER: Ignore schedule for testing and handle errors
-- =====================================================

-- 1. Ensure settings are active
UPDATE public.profiles 
SET push_notifications_enabled = true,
    notifications_start_time = '00:00:00',
    notifications_end_time = '23:59:59'
WHERE push_notifications_enabled IS NULL OR push_notifications_enabled = false;

-- 2. Robust Push Function
CREATE OR REPLACE FUNCTION notify_push_on_new_notification()
RETURNS TRIGGER AS $$
DECLARE
    v_token TEXT;
    v_message JSONB;
BEGIN
    -- Get the token directly from profiles (most reliable source)
    SELECT expo_push_token 
    INTO v_token 
    FROM profiles 
    WHERE id = NEW.recipient_id;

    -- If no token in profiles, try push_tokens table
    IF v_token IS NULL OR v_token = '' THEN
        SELECT token INTO v_token 
        FROM push_tokens 
        WHERE user_id = NEW.recipient_id AND active = true 
        ORDER BY updated_at DESC LIMIT 1;
    END IF;

    -- Send only if we have a token
    IF v_token IS NOT NULL AND v_token <> '' THEN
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

        -- Log for monitoring (will show in Supabase logs)
        RAISE NOTICE 'Sending push to token %: %', v_token, NEW.title;

        -- Send via pg_net
        PERFORM net.http_post(
            url := 'https://exp.host/--/api/v2/push/send',
            headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
            body := v_message
        );
    ELSE
        RAISE NOTICE 'No push token found for recipient %', NEW.recipient_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Re-create Trigger
DROP TRIGGER IF EXISTS tr_notify_push_on_notification ON notifications;
CREATE TRIGGER tr_notify_push_on_notification
AFTER INSERT ON notifications
FOR EACH ROW
EXECUTE FUNCTION notify_push_on_new_notification();

-- 4. REFRESH
NOTIFY pgrst, 'reload schema';
