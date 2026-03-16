-- Comprehensive migration to add team_id and backfill data
-- This ensures all transactional tables have a team_id column and existing records are correctly assigned.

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
            
            -- 1. Add team_id column if it doesn't exist
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns 
                WHERE table_schema = 'public' 
                AND table_name = t_name 
                AND column_name = 'team_id'
            ) THEN
                EXECUTE format('ALTER TABLE public.%I ADD COLUMN team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL', t_name);
                EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I(team_id)', 'idx_' || t_name || '_team', t_name);
                RAISE NOTICE 'Added team_id column to table %', t_name;
            END IF;

            -- 2. Backfill team_id from player_teams for records where it's currently NULL
            -- (Only if player_id exists in the table)
            IF EXISTS (
                SELECT 1 FROM information_schema.columns 
                WHERE table_schema = 'public' 
                AND table_name = t_name 
                AND column_name = 'player_id'
            ) THEN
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

        END IF;
    END LOOP;
END $$;
