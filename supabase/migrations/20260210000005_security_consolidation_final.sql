-- =====================================================
-- 🛡️ ENTERPRISE SECURITY CONSOLIDATION - MULTI-TENANT FIX
-- =====================================================
-- This migration fixes data leaks and isolation gaps in the RLS system.
-- It ensures that even admins can only see data from their own organization.
-- =====================================================

-- 0. SELF-HEALING: Ensure all tables exist and have organization_id
-- These must run OUTSIDE the DO block because DDL isn't allowed directly inside PL/pgSQL

-- data_access_permissions
CREATE TABLE IF NOT EXISTS public.data_access_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.organizations(id)
);
ALTER TABLE public.data_access_permissions ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- data_export_requests
CREATE TABLE IF NOT EXISTS public.data_export_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.organizations(id)
);
ALTER TABLE public.data_export_requests ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- performance_test_types
CREATE TABLE IF NOT EXISTS public.performance_test_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT,
    organization_id UUID REFERENCES public.organizations(id)
);
ALTER TABLE public.performance_test_types ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);


DO $$
DECLARE
    default_org_id UUID := '00000000-0000-0000-0000-000000000001';
    v_table_name text;
    r record;
    v_org_id UUID;
    v_sql text;
BEGIN
    -- 1. EXTEND SCHEMA FOR AUDIT LOGS
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'audit_logs' AND column_name = 'organization_id') THEN
        ALTER TABLE public.audit_logs ADD COLUMN organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        -- Backfill existing logs from profiles
        UPDATE public.audit_logs al
        SET organization_id = p.current_organization_id
        FROM public.profiles p
        WHERE al.profile_id = p.id;
        
        -- Fallback for system logs
        UPDATE public.audit_logs SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    -- 2. UPDATE SECURITY SETTINGS TO BE MULTI-TENANT
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'security_settings' AND column_name = 'organization_id') THEN
        ALTER TABLE public.security_settings ADD COLUMN organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.security_settings SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    -- 3. UPDATE AUDIT TRIGGER TO CAPTURE ORGANIZATION
    CREATE OR REPLACE FUNCTION log_data_change()
    RETURNS TRIGGER AS $body$
    DECLARE
        v_org_id UUID;
    BEGIN
        -- Try to get org_id from the record being changed
        IF (TG_OP = 'DELETE') THEN
            BEGIN v_org_id := OLD.organization_id; EXCEPTION WHEN OTHERS THEN v_org_id := NULL; END;
        ELSE
            BEGIN v_org_id := NEW.organization_id; EXCEPTION WHEN OTHERS THEN v_org_id := NULL; END;
        END IF;

        -- Fallback to user's profile if not found in record
        IF v_org_id IS NULL THEN
            v_org_id := public.user_organization_id();
        END IF;

        INSERT INTO public.audit_logs (
            user_id,
            profile_id,
            action,
            resource_type,
            resource_id,
            details,
            organization_id
        ) VALUES (
            auth.uid(),
            auth.uid(),
            TG_OP,
            TG_TABLE_NAME,
            COALESCE(NEW.id, OLD.id),
            jsonb_build_object(
                'old', to_jsonb(OLD),
                'new', to_jsonb(NEW)
            ),
            v_org_id
        );
        RETURN COALESCE(NEW, OLD);
    END;
    $body$ LANGUAGE plpgsql SECURITY DEFINER;

    -- 4. FIX "USING (TRUE)" LEAKS (VALD, ETC.)
    -- Drop leaky policies
    DROP POLICY IF EXISTS "Enable read for authenticated users" ON public.vald_tests;
    DROP POLICY IF EXISTS "Enable insert for authenticated users" ON public.vald_tests;
    
    -- Ensure vald_tests has organization_id
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vald_tests' AND column_name = 'organization_id') THEN
        ALTER TABLE public.vald_tests ADD COLUMN organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
        UPDATE public.vald_tests SET organization_id = default_org_id WHERE organization_id IS NULL;
    END IF;

    -- 5. APPLY STRICT RLS TO REMAINING TABLES
    -- This handles tables that were missed or partially configured
    -- Note: Removing 'injury_recovery_daily' from list to avoid conflict with specific migration recently added.
    FOR v_table_name IN 
        SELECT unnest(ARRAY[
            'audit_logs',
            'vald_tests',
            'performance_test_results',
            'performance_test_types',
            'body_composition',
            'daily_availability',
            'security_settings',
            'data_access_permissions',
            'data_export_requests'
        ])
    LOOP
        -- Enable RLS
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table_name);
        
        -- Drop ALL existing policies for these tables to start clean
        -- Drop ALL existing policies for these tables to start clean
        FOR r IN 
            SELECT policyname, tablename
            FROM pg_policies 
            WHERE schemaname = 'public' AND tablename = v_table_name
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, r.tablename);
        END LOOP;

        -- Create strict organization-scoped policy
        -- FOR ALL covers SELECT, INSERT, UPDATE, DELETE
        EXECUTE format('CREATE POLICY "Org Access %s" ON public.%I FOR ALL TO authenticated USING (organization_id = public.user_organization_id()) WITH CHECK (organization_id = public.user_organization_id())', v_table_name, v_table_name);
    END LOOP;

    -- 6. SPECIAL CASE: Audit Logs (Admins want to see their own logs)
    -- We already added the Org Access policy above, but let's make sure it's correct for reading.
    -- The FOR ALL policy above actually handles it if the user is an admin, because they can only see 
    -- logs where organization_id matches theirs.

    -- 7. CLEANUP OLD LEAKY POLICIES ON OTHER TABLES (Safety Net)
    DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.incidents;
    DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.incidents;
    DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.incidents;

    -- 8. ADD MISSING AUDIT TRIGGERS
    IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_vald_tests_changes') THEN
        CREATE TRIGGER audit_vald_tests_changes
            AFTER INSERT OR UPDATE OR DELETE ON public.vald_tests
            FOR EACH ROW EXECUTE FUNCTION log_data_change();
    END IF;

    IF NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'audit_injury_recovery_daily') THEN
        CREATE TRIGGER audit_injury_recovery_daily
            AFTER INSERT OR UPDATE OR DELETE ON public.injury_recovery_daily
            FOR EACH ROW EXECUTE FUNCTION log_data_change();
    END IF;

END $$;
