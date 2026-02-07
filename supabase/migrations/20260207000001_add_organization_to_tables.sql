-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Add organization_id to tables
-- =====================================================
-- This migration adds organization_id column to all
-- data tables and creates indexes for performance
-- =====================================================

-- 1. Add current_organization_id to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS current_organization_id UUID REFERENCES public.organizations(id);

CREATE INDEX IF NOT EXISTS idx_profiles_current_org ON public.profiles(current_organization_id);

-- 2. Add organization_id to all data tables (only if they exist)

-- Players
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'players') THEN
        ALTER TABLE public.players ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_players_org ON public.players(organization_id);
    END IF;
END $$;

-- Staff
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'staff') THEN
        ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_staff_org ON public.staff(organization_id);
    END IF;
END $$;

-- Injuries
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'injuries') THEN
        ALTER TABLE public.injuries ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_injuries_org ON public.injuries(organization_id);
    END IF;
END $$;

-- Treatments
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'treatments') THEN
        ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_treatments_org ON public.treatments(organization_id);
    END IF;
END $$;

-- Sessions
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sessions') THEN
        ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_sessions_org ON public.sessions(organization_id);
    END IF;
END $$;

-- Wellness Logs
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'wellness_logs') THEN
        ALTER TABLE public.wellness_logs ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_wellness_logs_org ON public.wellness_logs(organization_id);
    END IF;
END $$;

-- RPE Logs
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'rpe_logs') THEN
        ALTER TABLE public.rpe_logs ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_rpe_logs_org ON public.rpe_logs(organization_id);
    END IF;
END $$;

-- External Load
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'external_load') THEN
        ALTER TABLE public.external_load ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_external_load_org ON public.external_load(organization_id);
    END IF;
END $$;

-- Assessments
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'assessments') THEN
        ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_assessments_org ON public.assessments(organization_id);
    END IF;
END $$;

-- Exercises
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'exercises') THEN
        ALTER TABLE public.exercises ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_exercises_org ON public.exercises(organization_id);
    END IF;
END $$;

-- Calendar Events
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'calendar_events') THEN
        ALTER TABLE public.calendar_events ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_calendar_events_org ON public.calendar_events(organization_id);
    END IF;
END $$;

-- Incidents
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'incidents') THEN
        ALTER TABLE public.incidents ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_incidents_org ON public.incidents(organization_id);
    END IF;
END $$;

-- Notifications
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'notifications') THEN
        ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS idx_notifications_org ON public.notifications(organization_id);
    END IF;
END $$;

-- Medical Consultations (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'medical_consultations') THEN
        ALTER TABLE public.medical_consultations 
        ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        
        CREATE INDEX IF NOT EXISTS idx_medical_consultations_org ON public.medical_consultations(organization_id);
    END IF;
END $$;

-- Club Settings (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'club_settings') THEN
        ALTER TABLE public.club_settings 
        ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        
        CREATE INDEX IF NOT EXISTS idx_club_settings_org ON public.club_settings(organization_id);
    END IF;
END $$;

-- Methodology Config (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'methodology_config') THEN
        ALTER TABLE public.methodology_config 
        ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        
        CREATE INDEX IF NOT EXISTS idx_methodology_config_org ON public.methodology_config(organization_id);
    END IF;
END $$;

-- Integrations Config (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'integrations_config') THEN
        ALTER TABLE public.integrations_config 
        ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        
        CREATE INDEX IF NOT EXISTS idx_integrations_config_org ON public.integrations_config(organization_id);
    END IF;
END $$;

-- VALD Tests (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'vald_tests') THEN
        ALTER TABLE public.vald_tests 
        ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        
        CREATE INDEX IF NOT EXISTS idx_vald_tests_org ON public.vald_tests(organization_id);
    END IF;
END $$;

-- Assessment Results (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'assessment_results') THEN
        ALTER TABLE public.assessment_results 
        ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        
        CREATE INDEX IF NOT EXISTS idx_assessment_results_org ON public.assessment_results(organization_id);
    END IF;
END $$;

-- Player External Mappings (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'player_external_mapping') THEN
        ALTER TABLE public.player_external_mapping 
        ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        
        CREATE INDEX IF NOT EXISTS idx_player_external_mapping_org ON public.player_external_mapping(organization_id);
    END IF;
END $$;

-- Platform Integrations (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'platform_integrations') THEN
        ALTER TABLE public.platform_integrations 
        ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        
        CREATE INDEX IF NOT EXISTS idx_platform_integrations_org ON public.platform_integrations(organization_id);
    END IF;
END $$;
