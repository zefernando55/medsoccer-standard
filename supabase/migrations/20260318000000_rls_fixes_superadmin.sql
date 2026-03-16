-- =====================================================
-- 🛡️ MIGRACIÓN DE REPARACIÓN INTEGRAL: MULTI-TEAM & RLS
-- =====================================================
-- Esta migración asegura que la estructura existan antes de aplicar políticas.

-- 1. Asegurar tabla player_teams
CREATE TABLE IF NOT EXISTS public.player_teams (
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE,
    team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE,
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (player_id, team_id)
);

-- Índices de rendimiento
CREATE INDEX IF NOT EXISTS idx_player_teams_team ON public.player_teams(team_id);
CREATE INDEX IF NOT EXISTS idx_player_teams_player ON public.player_teams(player_id);

-- Habilitar RLS
ALTER TABLE public.player_teams ENABLE ROW LEVEL SECURITY;

-- 2. Asegurar que las tablas transaccionales tengan team_id
DO $$
BEGIN
    -- Lista de tablas que deben tener team_id para el filtrado por equipo
    DECLARE
        tables text[] := ARRAY[
            'sessions', 'injuries', 'treatments', 'wellness_logs', 
            'field_tests', 'strength_assessments', 'sprint_kinematics', 
            'jump_tests', 'mobility_assessments', 'body_composition', 
            'assessment_alerts', 'incidents', 'medical_consultations', 
            'daily_availability', 'nutrition_intake_logs'
        ];
        t text;
    BEGIN
        FOREACH t IN ARRAY tables LOOP
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns 
                WHERE table_schema = 'public' AND table_name = t AND column_name = 'team_id'
            ) THEN
                EXECUTE format('ALTER TABLE public.%I ADD COLUMN team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL', t);
                EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I(team_id)', 'idx_' || t || '_team', t);
            END IF;
        END LOOP;
    END;
END $$;

-- 3. Políticas de Seguridad para player_teams (Incluyendo Superadmin)
DO $$
BEGIN
    DROP POLICY IF EXISTS "Public player_teams access" ON public.player_teams;
    DROP POLICY IF EXISTS "Superadmin and Org access to player_teams" ON public.player_teams;
    
    CREATE POLICY "Superadmin and Org access to player_teams" ON public.player_teams 
    FOR ALL TO authenticated 
    USING (
        public.am_i_superadmin()
        OR EXISTS (
            SELECT 1 FROM public.players p
            WHERE p.id = player_teams.player_id
            AND p.organization_id IN (
                SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()
            )
        )
    )
    WITH CHECK (
        public.am_i_superadmin()
        OR EXISTS (
            SELECT 1 FROM public.teams t
            WHERE t.id = player_teams.team_id
            AND t.organization_id IN (
                SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()
            )
        )
    );
END $$;

-- 4. Actualizar conteo de equipos (Fix para el join table)
CREATE OR REPLACE FUNCTION public.get_org_teams_admin(target_org_id UUID)
RETURNS TABLE (
    id UUID,
    name TEXT,
    color TEXT,
    is_default BOOLEAN,
    created_at TIMESTAMPTZ,
    player_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NOT (
        public.am_i_superadmin() OR 
        EXISTS (
            SELECT 1 FROM public.organization_members 
            WHERE user_id = auth.uid() 
            AND organization_id = target_org_id 
            AND role IN ('owner', 'admin')
        )
    ) THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    RETURN QUERY
    SELECT 
        t.id,
        t.name,
        t.color,
        t.is_default,
        t.created_at,
        (SELECT COUNT(*) FROM public.player_teams pt 
         JOIN public.players p ON p.id = pt.player_id 
         WHERE pt.team_id = t.id AND (p.deleted_at IS NULL)) as player_count
    FROM public.teams t
    WHERE t.organization_id = target_org_id
    AND (t.deleted_at IS NULL)
    ORDER BY t.is_default DESC, t.name ASC;
END;
$$;

NOTIFY pgrst, 'reload schema';
