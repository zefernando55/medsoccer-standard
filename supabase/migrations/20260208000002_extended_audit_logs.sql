-- Extended Audit Logs Protection
-- Adds audit triggers to all remaining sensitive tables

-- Reuse the existing log_data_change() function defined in 20260126000000_enterprise_security.sql
-- If it doesn't exist (unlikely if migrations were applied), we would define it here, but we'll assume it exists.

-- Add audit triggers to the remaining tables
DO $$
BEGIN
    -- Treatments
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'treatments') THEN
        IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_treatments_changes') THEN
            CREATE TRIGGER audit_treatments_changes
                AFTER INSERT OR UPDATE OR DELETE ON public.treatments
                FOR EACH ROW EXECUTE FUNCTION log_data_change();
        END IF;
    END IF;

    -- Sessions (Training/Readaptation)
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'sessions') THEN
        IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_sessions_changes') THEN
            CREATE TRIGGER audit_sessions_changes
                AFTER INSERT OR UPDATE OR DELETE ON public.sessions
                FOR EACH ROW EXECUTE FUNCTION log_data_change();
        END IF;
    END IF;

    -- Assessments
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'assessments') THEN
        IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_assessments_changes') THEN
            CREATE TRIGGER audit_assessments_changes
                AFTER INSERT OR UPDATE OR DELETE ON public.assessments
                FOR EACH ROW EXECUTE FUNCTION log_data_change();
        END IF;
    END IF;

    -- Incidents
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'incidents') THEN
        IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_incidents_changes') THEN
            CREATE TRIGGER audit_incidents_changes
                AFTER INSERT OR UPDATE OR DELETE ON public.incidents
                FOR EACH ROW EXECUTE FUNCTION log_data_change();
        END IF;
    END IF;

    -- RPE Logs
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'rpe_logs') THEN
        IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_rpe_logs_changes') THEN
            CREATE TRIGGER audit_rpe_logs_changes
                AFTER INSERT OR UPDATE OR DELETE ON public.rpe_logs
                FOR EACH ROW EXECUTE FUNCTION log_data_change();
        END IF;
    END IF;

    -- External Load
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'external_load') THEN
        IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_external_load_changes') THEN
            CREATE TRIGGER audit_external_load_changes
                AFTER INSERT OR UPDATE OR DELETE ON public.external_load
                FOR EACH ROW EXECUTE FUNCTION log_data_change();
        END IF;
    END IF;

    -- Staff
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'staff') THEN
        IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_staff_changes') THEN
            CREATE TRIGGER audit_staff_changes
                AFTER INSERT OR UPDATE OR DELETE ON public.staff
                FOR EACH ROW EXECUTE FUNCTION log_data_change();
        END IF;
    END IF;

    -- Calendar Events
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'calendar_events') THEN
        IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_calendar_events_changes') THEN
            CREATE TRIGGER audit_calendar_events_changes
                AFTER INSERT OR UPDATE OR DELETE ON public.calendar_events
                FOR EACH ROW EXECUTE FUNCTION log_data_change();
        END IF;
    END IF;

END $$;
