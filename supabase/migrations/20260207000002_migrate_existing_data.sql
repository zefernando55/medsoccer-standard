-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Migrate existing data
-- =====================================================
-- This migration assigns all existing data to the
-- default organization and sets up user memberships
-- =====================================================

-- Default organization ID
DO $$
DECLARE
    default_org_id UUID := '00000000-0000-0000-0000-000000000001';
BEGIN
    -- DISABLE TRIGGERS TEMPORARILY to avoid foreign key conflicts
    SET session_replication_role = replica;

    -- 1. Assign all existing players to default organization
    UPDATE public.players 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 2. Assign all existing staff to default organization
    UPDATE public.staff 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 3. Assign all existing injuries to default organization
    UPDATE public.injuries 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 4. Assign all existing treatments to default organization
    UPDATE public.treatments 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 5. Assign all existing sessions to default organization
    UPDATE public.sessions 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 6. Assign all existing wellness logs to default organization
    UPDATE public.wellness_logs 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 7. Assign all existing RPE logs to default organization
    UPDATE public.rpe_logs 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 8. Assign all existing external load to default organization
    UPDATE public.external_load 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 9. Assign all existing exercises to default organization
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'exercises') THEN
        UPDATE public.exercises 
        SET organization_id = default_org_id 
        WHERE organization_id IS NULL;
    END IF;

    -- 10. Assign all existing calendar events to default organization
    UPDATE public.calendar_events 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 11. Assign all existing incidents to default organization
    UPDATE public.incidents 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 12. Assign all existing notifications to default organization
    UPDATE public.notifications 
    SET organization_id = default_org_id 
    WHERE organization_id IS NULL;

    -- 13. Assign medical consultations (if exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'medical_consultations') THEN
        EXECUTE 'UPDATE public.medical_consultations SET organization_id = $1 WHERE organization_id IS NULL' 
        USING default_org_id;
    END IF;

    -- 14. Assign club settings (if exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'club_settings') THEN
        EXECUTE 'UPDATE public.club_settings SET organization_id = $1 WHERE organization_id IS NULL' 
        USING default_org_id;
    END IF;

    -- 15. Assign methodology config (if exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'methodology_config') THEN
        EXECUTE 'UPDATE public.methodology_config SET organization_id = $1 WHERE organization_id IS NULL' 
        USING default_org_id;
    END IF;

    -- 16. Assign API integrations config (if exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'integrations_config') THEN
        EXECUTE 'UPDATE public.integrations_config SET organization_id = $1 WHERE organization_id IS NULL' 
        USING default_org_id;
    END IF;

    -- 17. Assign VALD tests (if exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'vald_tests') THEN
        EXECUTE 'UPDATE public.vald_tests SET organization_id = $1 WHERE organization_id IS NULL' 
        USING default_org_id;
    END IF;

    -- 18. Assign assessment results (if exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'assessment_results') THEN
        EXECUTE 'UPDATE public.assessment_results SET organization_id = $1 WHERE organization_id IS NULL' 
        USING default_org_id;
    END IF;

    -- 19. Assign player external mapping (if exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'player_external_mapping') THEN
        EXECUTE 'UPDATE public.player_external_mapping SET organization_id = $1 WHERE organization_id IS NULL' 
        USING default_org_id;
    END IF;

    -- 20. Assign platform integrations (if exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'platform_integrations') THEN
        EXECUTE 'UPDATE public.platform_integrations SET organization_id = $1 WHERE organization_id IS NULL' 
        USING default_org_id;
    END IF;

    -- RE-ENABLE TRIGGERS
    SET session_replication_role = DEFAULT;

    -- 19. Create organization memberships for all existing users
    -- Map old roles to new organization roles
    INSERT INTO public.organization_members (organization_id, user_id, role)
    SELECT 
        default_org_id,
        p.id,
        CASE 
            WHEN p.role IN ('owner', 'admin', 'fisio', 'preparador', 'jugador') THEN p.role
            WHEN p.role = 'medico' THEN 'admin'  -- Map 'medico' to 'admin'
            ELSE 'jugador'  -- Default to 'jugador' for any unknown roles
        END as mapped_role
    FROM public.profiles p
    WHERE NOT EXISTS (
        SELECT 1 FROM public.organization_members om 
        WHERE om.user_id = p.id AND om.organization_id = default_org_id
    )
    ON CONFLICT (organization_id, user_id) DO NOTHING;

    -- 20. Set current organization for all existing users
    UPDATE public.profiles 
    SET current_organization_id = default_org_id 
    WHERE current_organization_id IS NULL;

    -- 21. Log migration results
    RAISE NOTICE 'Migration completed successfully';
    RAISE NOTICE 'Players migrated: %', (SELECT COUNT(*) FROM public.players WHERE organization_id = default_org_id);
    RAISE NOTICE 'Staff migrated: %', (SELECT COUNT(*) FROM public.staff WHERE organization_id = default_org_id);
    RAISE NOTICE 'Users added to default org: %', (SELECT COUNT(*) FROM public.organization_members WHERE organization_id = default_org_id);
END $$;
