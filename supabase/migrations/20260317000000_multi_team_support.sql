-- =====================================================
-- MULTI-TEAM SUPPORT AND DATA SCOPING
-- =====================================================

-- 1. Create player_teams join table for many-to-many relationship
CREATE TABLE IF NOT EXISTS public.player_teams (
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE,
    team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE,
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (player_id, team_id)
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_player_teams_team ON public.player_teams(team_id);
CREATE INDEX IF NOT EXISTS idx_player_teams_player ON public.player_teams(player_id);

-- Enable RLS
ALTER TABLE public.player_teams ENABLE ROW LEVEL SECURITY;

-- 2. Add team_id to transactional tables for scoping
-- Function to add team_id column safely
CREATE OR REPLACE FUNCTION add_team_id_column(table_name text)
RETURNS void AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = add_team_id_column.table_name 
        AND column_name = 'team_id'
    ) THEN
        EXECUTE format('ALTER TABLE public.%I ADD COLUMN team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL', add_team_id_column.table_name);
        EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I(team_id)', 'idx_' || add_team_id_column.table_name || '_team', add_team_id_column.table_name);
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Apply to all relevant tables
SELECT add_team_id_column('sessions');
SELECT add_team_id_column('injuries');
SELECT add_team_id_column('treatments');
SELECT add_team_id_column('wellness_logs');
SELECT add_team_id_column('field_tests');
SELECT add_team_id_column('strength_assessments');
SELECT add_team_id_column('sprint_kinematics');
SELECT add_team_id_column('jump_tests');
SELECT add_team_id_column('mobility_assessments');
SELECT add_team_id_column('body_composition');
SELECT add_team_id_column('assessment_alerts');
SELECT add_team_id_column('incidents');
SELECT add_team_id_column('medical_consultations');
SELECT add_team_id_column('daily_availability');
SELECT add_team_id_column('nutrition_intake_logs');

DROP FUNCTION add_team_id_column(text);

-- 3. Migrate existing data from players table
-- Assuming players table still has a team_id column from the previous migration behavior
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'players' 
        AND column_name = 'team_id'
    ) THEN
        -- Insert primary team relationships
        INSERT INTO public.player_teams (player_id, team_id, is_primary)
        SELECT id, team_id, true
        FROM public.players
        WHERE team_id IS NOT NULL
        ON CONFLICT (player_id, team_id) DO UPDATE SET is_primary = true;
    END IF;
END $$;

-- 4. Unified RLS Policies for player_teams
DO $$
BEGIN
    DROP POLICY IF EXISTS "Public player_teams access" ON public.player_teams;
    CREATE POLICY "Public player_teams access" ON public.player_teams 
    FOR ALL TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM public.players p
            WHERE p.id = player_teams.player_id
            AND p.organization_id IN (
                SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()
            )
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.teams t
            WHERE t.id = player_teams.team_id
            AND t.organization_id IN (
                SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()
            )
        )
    );
END $$;
