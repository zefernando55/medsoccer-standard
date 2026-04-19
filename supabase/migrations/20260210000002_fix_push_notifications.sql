[@sentry/nextjs - After Production Compile] Warning: No auth token provided. Will not upload source maps. Please set the `authToken` option. You can find information on how to generate a Sentry auth token here: https://docs.sentry.io/api/auth/
✓ Completed runAfterProductionCompile in 548ms
  Running TypeScript ...
Failed to type check.

./components/ImportBodyCompositionModal.tsx:386:88
Type error: Argument of type '"common.select"' is not assignable to parameter of type '"security" | "nutrition" | "notifications" | "admin" | "vald" | "players" | "common" | "nav" | "medical" | "alerts" | "charts" | "light_mode" | "dark_mode" | "dashboard" | "load" | ... 2575 more ... | "plans.per_month"'.

  384 | ...                    onChange={e => setPlayersMap({ ...playersMap, [nameKey]: e.target....
  385 | ...                >
> 386 | ...                    <option value="">-- {t('common.select')} --</option>
      |                                               ^
  387 | ...                    {dbPlayers.map(p => (
  388 | ...                        <option key={p.id} value={p.id}>{p.name}</option>
  389 | ...                    ))}
Next.js build worker exited with code: 1 and signal: null
Error: Process completed with exit code 1.-- =====================================================
-- FIX PUSH NOTIFICATIONS
-- =====================================================

-- 1. Ensure extensions
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Create a logs table for debugging (optional but recommended)
CREATE TABLE IF NOT EXISTS notification_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notification_id UUID,
    recipient_id UUID,
    status TEXT,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
ALTER TABLE notification_logs ENABLE ROW LEVEL SECURITY;

-- 3. Update the trigger function
CREATE OR REPLACE FUNCTION notify_push_on_new_notification()
RETURNS TRIGGER AS $$
DECLARE
    v_token TEXT;
    v_enabled BOOLEAN;
    v_start_time TIME;
    v_end_time TIME;
    v_now TIME := CURRENT_TIME;
    v_should_send BOOLEAN := false;
    v_response_id UUID;
BEGIN
    -- 1. Find the recipient's settings
    SELECT expo_push_token, push_notifications_enabled, notifications_start_time, notifications_end_time
    INTO v_token, v_enabled, v_start_time, v_end_time
    FROM profiles
    WHERE id = NEW.recipient_id;

    -- Log attempt
    INSERT INTO notification_logs (notification_id, recipient_id, status, details)
    VALUES (NEW.id, NEW.recipient_id, 'processing', jsonb_build_object(
        'token', v_token, 
        'enabled', v_enabled, 
        'start', v_start_time, 
        'end', v_end_time, 
        'now', v_now,
        'type', NEW.type
    ));

    -- 2. Check conditions
    IF v_token IS NOT NULL AND v_token <> '' AND v_enabled = true THEN
        -- Check schedule OR if it's an alert (high priority)
        IF (NEW.type = 'alert') OR (v_now >= v_start_time AND v_now <= v_end_time) THEN
            v_should_send := true;
        ELSE
            -- Log skipped due to schedule
            UPDATE notification_logs 
            SET status = 'skipped_schedule' 
            WHERE notification_id = NEW.id;
        END IF;

        IF v_should_send THEN
            -- Send via pg_net (HTTP POST)
            PERFORM net.http_post(
                url := 'https://exp.host/--/api/v2/push/send',
                headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
                body := jsonb_build_object(
                    'to', v_token,
                    'title', NEW.title,
                    'body', COALESCE(NEW.message, ''),
                    'sound', 'default',
                    'data', jsonb_build_object(
                        'id', NEW.id,
                        'action_type', NEW.action_type,
                        'action_id', NEW.action_id
                    )
                )
            );

            -- Log sent
            UPDATE notification_logs 
            SET status = 'sent_request' 
            WHERE notification_id = NEW.id;
        END IF;
    ELSE
        -- Log skipped due to settings
        UPDATE notification_logs 
        SET status = 'skipped_settings' 
        WHERE notification_id = NEW.id;
    END IF;

    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    -- Log error
    INSERT INTO notification_logs (notification_id, recipient_id, status, details)
    VALUES (NEW.id, NEW.recipient_id, 'error', jsonb_build_object('error', SQLERRM));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Re-create trigger to be sure
DROP TRIGGER IF EXISTS tr_notify_push_on_notification ON notifications;
CREATE TRIGGER tr_notify_push_on_notification
AFTER INSERT ON notifications
FOR EACH ROW
EXECUTE FUNCTION notify_push_on_new_notification();
