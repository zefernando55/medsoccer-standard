-- =====================================================
-- GLOBAL SCHEMA REPAIR: CONSOLIDATE ALL DATA TABLES
-- =====================================================

DO $$
BEGIN
    -- 1. REPAIR TREATMENTS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'treatments') THEN
        -- Check body_zone
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'body_zone') THEN
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'body_part') THEN
                ALTER TABLE public.treatments RENAME COLUMN body_part TO body_zone;
            ELSE
                ALTER TABLE public.treatments ADD COLUMN body_zone TEXT;
            END IF;
        END IF;

        -- Check treatment_date
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'treatment_date') THEN
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'date') THEN
                ALTER TABLE public.treatments RENAME COLUMN date TO treatment_date;
            ELSE
                ALTER TABLE public.treatments ADD COLUMN treatment_date DATE DEFAULT CURRENT_DATE;
            END IF;
        END IF;

        -- Ensure other columns
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'treatment_time') THEN
            ALTER TABLE public.treatments ADD COLUMN treatment_time TIME DEFAULT '10:00';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'duration') THEN
            ALTER TABLE public.treatments ADD COLUMN duration INTEGER DEFAULT 30;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'intensity') THEN
            ALTER TABLE public.treatments ADD COLUMN intensity TEXT DEFAULT 'media';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'treatment_type') THEN
            ALTER TABLE public.treatments ADD COLUMN treatment_type TEXT DEFAULT 'preventivo';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'fisio_id') THEN
            ALTER TABLE public.treatments ADD COLUMN fisio_id UUID REFERENCES auth.users(id);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'staff_id') THEN
            ALTER TABLE public.treatments ADD COLUMN staff_id UUID; -- REFERENCES public.staff(id) if exists
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'organization_id') THEN
            ALTER TABLE public.treatments ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
        END IF;

        COMMENT ON TABLE public.treatments IS 'Tabla de tratamientos refactorizada';
    END IF;

    -- 2. REPAIR SESSIONS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sessions') THEN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'session_type') THEN
            ALTER TABLE public.sessions ADD COLUMN session_type TEXT DEFAULT 'prevention';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'session_date') THEN
            ALTER TABLE public.sessions ADD COLUMN session_date DATE DEFAULT CURRENT_DATE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'organization_id') THEN
            ALTER TABLE public.sessions ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'exercises') THEN
            ALTER TABLE public.sessions ADD COLUMN exercises JSONB DEFAULT '[]'::jsonb;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'work_type') THEN
            ALTER TABLE public.sessions ADD COLUMN work_type TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'duration_minutes') THEN
            ALTER TABLE public.sessions ADD COLUMN duration_minutes INTEGER DEFAULT 60;
        END IF;

        COMMENT ON TABLE public.sessions IS 'Tabla de sesiones refactorizada';
    END IF;

    -- 3. REPAIR WELLNESS_LOGS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'wellness_logs') THEN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'sleep_quality') THEN
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'sleep') THEN
                ALTER TABLE public.wellness_logs RENAME COLUMN sleep TO sleep_quality;
            END IF;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'mood_level') THEN
            ALTER TABLE public.wellness_logs ADD COLUMN mood_level INTEGER DEFAULT 3;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'wellness_logs' AND column_name = 'organization_id') THEN
            ALTER TABLE public.wellness_logs ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
        END IF;

        COMMENT ON TABLE public.wellness_logs IS 'Tabla de wellness refactorizada';
    END IF;

    -- 4. REPAIR INCIDENTS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'incidents') THEN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'incidents' AND column_name = 'organization_id') THEN
            ALTER TABLE public.incidents ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'incidents' AND column_name = 'active') THEN
            ALTER TABLE public.incidents ADD COLUMN active BOOLEAN DEFAULT true;
        END IF;

        COMMENT ON TABLE public.incidents IS 'Tabla de incidencias refactorizada';
    END IF;

    -- 5. REPAIR RPE_LOGS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'rpe_logs') THEN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'rpe_logs' AND column_name = 'organization_id') THEN
            ALTER TABLE public.rpe_logs ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
        END IF;
        
        COMMENT ON TABLE public.rpe_logs IS 'Tabla de RPE refactorizada';
    END IF;

END $$;
