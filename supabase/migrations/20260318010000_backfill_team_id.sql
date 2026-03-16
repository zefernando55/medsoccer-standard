-- Migration to backfill team_id in transactional tables based on player team assignments
-- This identifies orphaned records (team_id IS NULL) and assigns them to the player's primary/first team.

DO $$
DECLARE
    t_name text;
    tables text[] := ARRAY[
        'sessions', 'injuries', 'treatments', 'wellness_logs', 
        'field_tests', 'strength_assessments', 'sprint_kinematics', 
        'jump_tests', 'mobility_assessments', 'body_composition', 
        'assessment_alerts', 'incidents', 'medical_consultations', 
        'daily_availability', 'nutrition_intake_logs', 'nutrition_supplements',
        'hydration_logs', 'blood_analytics', 'cpk_controls', 'vald_tests',
        'performance_test_results', 'assessments', 'external_load'
    ];
BEGIN
    FOREACH t_name IN ARRAY tables
    LOOP
        -- Check if table exists
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = t_name) THEN
            -- Update team_id from player_teams for records where it's currently NULL
            -- We take the is_primary team if available, otherwise any team assigned to the player
            EXECUTE format('
                UPDATE public.%I t
                SET team_id = (
                    SELECT team_id FROM public.player_teams pt
                    WHERE pt.player_id = t.player_id
                    ORDER BY is_primary DESC, created_at ASC
                    LIMIT 1
                )
                WHERE t.team_id IS NULL AND t.player_id IS NOT NULL', t_name);
                
            RAISE NOTICE 'Backfilled team_id for table %', t_name;
        END IF;
    END LOOP;
END $$;
